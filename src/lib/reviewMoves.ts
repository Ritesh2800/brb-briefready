import type {
  BriefItemStatus,
  BriefProject,
  DraftQuestion,
  ReviewItem,
  TrackerFact,
  TrackerTodo,
} from '@/types/brief'

/** The parts of a brief that change when a review card is dragged between columns. */
export type ReviewMoveResult = Pick<
  BriefProject,
  'reviewItems' | 'questions' | 'confirmedFacts' | 'todoItems' | 'highlights'
>

const TITLE_PREFIX = /^(Deliverable|Constraint \/ Spec|Asset \/ Context|Milestone \/ Constraint|Vague term):\s*/i

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)
const lower = (text: string | undefined) => (text ?? '').toLowerCase()

/**
 * Older briefs (analysed before review items carried link ids) are matched to their
 * question / todo / fact by quote and title text instead.
 */
function linkedQuestion(item: ReviewItem, q: DraftQuestion) {
  if (item.questionId) return q.id === item.questionId
  return (
    q.id === `q-move-${item.id}` ||
    (!!item.quote && lower(q.reason).includes(lower(item.quote))) ||
    lower(q.reason).includes(lower(item.title))
  )
}

function linkedTodo(item: ReviewItem, t: TrackerTodo) {
  if (item.todoId) return t.id === item.todoId
  return t.id === `todo-move-${item.id}` || (!!item.quote && lower(t.linkedQuote) === lower(item.quote))
}

function linkedFact(item: ReviewItem, f: TrackerFact, cleanTitle: string) {
  if (item.factId) return f.id === item.factId
  return (
    f.id === `fact-move-${item.id}` ||
    (!!item.quote && lower(f.quote) === lower(item.quote)) ||
    lower(f.label) === lower(cleanTitle)
  )
}

/**
 * Moves a review card to another column and keeps the follow-up questions, the two trackers
 * and the highlights in the original text consistent with it:
 *  - to Confirmed: its question and open task are removed and a confirmed fact is added;
 *  - to Unclear / Missing: its confirmed fact is removed and a question + task are (re)created.
 */
export function syncReviewItemMove(
  project: BriefProject,
  itemId: string,
  targetStatus: BriefItemStatus,
  /** Drop the card just above this one; `null` puts it at the bottom of the column, `undefined` keeps its place. */
  beforeId?: string | null,
): ReviewMoveResult {
  const unchanged: ReviewMoveResult = {
    reviewItems: project.reviewItems,
    questions: project.questions,
    confirmedFacts: project.confirmedFacts,
    todoItems: project.todoItems,
    highlights: project.highlights,
  }
  const item = project.reviewItems.find((r) => r.id === itemId)
  if (!item) return unchanged
  if (item.status === targetStatus) {
    // Same column: only the order changes, and the message follows it.
    if (beforeId === undefined) return unchanged
    const reviewItems = placeItem(project.reviewItems, item, beforeId)
    if (reviewItems.every((r, i) => r === project.reviewItems[i])) return unchanged
    return { ...unchanged, reviewItems, questions: orderQuestionsByBoard(reviewItems, project.questions) }
  }

  const cleanTitle = item.title.replace(TITLE_PREFIX, '')
  const questionId = item.questionId ?? `q-move-${item.id}`
  const todoId = item.todoId ?? `todo-move-${item.id}`
  const factId = item.factId ?? `fact-move-${item.id}`

  let questions = project.questions
  let todoItems = project.todoItems
  let confirmedFacts = project.confirmedFacts

  if (targetStatus === 'confirmed') {
    const removedTodoIds = new Set(todoItems.filter((t) => linkedTodo(item, t)).map((t) => t.id))
    questions = questions.filter((q) => !linkedQuestion(item, q))
    todoItems = todoItems.filter((t) => !removedTodoIds.has(t.id))
    // Drop "marked resolved" facts that belonged to the removed tasks.
    confirmedFacts = confirmedFacts.filter((f) => !removedTodoIds.has(f.id.replace(/^manual-/, '')))
    if (!confirmedFacts.some((f) => f.id === factId)) {
      confirmedFacts = [
        ...confirmedFacts,
        {
          id: factId,
          category: item.category,
          label: clip(cleanTitle, 600),
          detail: 'Marked confirmed by you during review.',
          ...(item.quote ? { quote: clip(item.quote, 600) } : {}),
          round: project.iteration,
        },
      ]
    }
  } else {
    const priority: DraftQuestion['priority'] = targetStatus === 'missing' ? 'high' : 'medium'
    confirmedFacts = confirmedFacts.filter((f) => !linkedFact(item, f, cleanTitle))

    if (questions.some((q) => linkedQuestion({ ...item, questionId }, q))) {
      // Already asked: bring it back into the message with the new column's priority.
      questions = questions.map((q) =>
        linkedQuestion({ ...item, questionId }, q)
          ? {
              ...q,
              priority,
              included: true,
              ...(q.id === `q-move-${item.id}`
                ? { reason: clip(targetStatus === 'missing' ? `Missing: ${cleanTitle}` : `Unclear: ${cleanTitle}`, 300) }
                : {}),
            }
          : q,
      )
    } else {
      const text =
        item.suggestedQuestion ??
        (item.quote
          ? `Could you clarify what you have in mind for "${item.quote}"?`
          : `Could you confirm your expectations for ${cleanTitle.toLowerCase()}?`)
      questions = [
        ...questions,
        {
          id: questionId,
          priority,
          question: clip(text, 1000),
          reason: clip(item.quote ? `Unclear wording: "${item.quote}"` : `Missing: ${cleanTitle}`, 300),
          included: true,
          category: item.category,
        },
      ]
    }

    if (todoItems.some((t) => linkedTodo({ ...item, todoId }, t))) {
      todoItems = todoItems.map((t) =>
        linkedTodo({ ...item, todoId }, t) ? { ...t, severity: targetStatus, done: false } : t,
      )
    } else {
      todoItems = [
        ...todoItems,
        {
          id: todoId,
          category: item.category,
          task: clip(`${targetStatus === 'missing' ? 'Confirm' : 'Clarify'} ${cleanTitle}`, 600),
          severity: targetStatus,
          priority,
          done: false,
          ...(item.quote ? { linkedQuote: clip(item.quote, 600) } : {}),
          round: project.iteration,
        },
      ]
    }
  }

  const explanation =
    targetStatus === 'confirmed'
      ? 'Marked confirmed by you'
      : targetStatus === 'unclear'
        ? 'Marked unclear by you'
        : 'Moved here by you'

  const moved: ReviewItem = {
    ...item,
    status: targetStatus,
    movedByUser: true,
    explanation,
    questionId,
    todoId,
    factId,
  }
  const reviewItems = placeItem(project.reviewItems, moved, beforeId ?? null)
  questions = orderQuestionsByBoard(reviewItems, questions)

  const highlightStatus = targetStatus === 'confirmed' ? 'confirmed' : 'unclear'
  const highlights = project.highlights.map((h) =>
    h.reviewId === itemId ? { ...h, status: highlightStatus as 'confirmed' | 'unclear' } : h,
  )

  return { reviewItems, questions, confirmedFacts, todoItems, highlights }
}

/** Puts `item` just above `beforeId` (or at the end), replacing its old copy. */
function placeItem(items: ReviewItem[], item: ReviewItem, beforeId: string | null): ReviewItem[] {
  const rest = items.filter((r) => r.id !== item.id)
  const at = beforeId ? rest.findIndex((r) => r.id === beforeId) : -1
  if (at < 0) return [...rest, item]
  return [...rest.slice(0, at), item, ...rest.slice(at)]
}

/** The message reads the board left to right, top to bottom: Unclear cards, then Missing ones. */
const MESSAGE_COLUMNS: BriefItemStatus[] = ['unclear', 'missing']

/**
 * Re-orders the questions that belong to Unclear / Missing cards so the client message follows
 * the board. Questions with no card (added by hand, or extra AI ones) keep their places; the
 * card questions are dealt into the slots the card questions already held.
 */
export function orderQuestionsByBoard(items: ReviewItem[], questions: DraftQuestion[]): DraftQuestion[] {
  const byId = new Map(questions.map((q) => [q.id, q]))
  const ordered: DraftQuestion[] = []
  const taken = new Set<string>()
  for (const status of MESSAGE_COLUMNS) {
    for (const item of items) {
      if (item.status !== status) continue
      const q = questions.find((x) => !taken.has(x.id) && linkedQuestion(item, x))
      if (!q) continue
      taken.add(q.id)
      ordered.push(byId.get(q.id)!)
    }
  }
  if (!ordered.length) return questions
  let next = 0
  const result = questions.map((q) => (taken.has(q.id) ? ordered[next++] : q))
  return result.every((q, i) => q === questions[i]) ? questions : result
}

/**
 * Ticks a to-do on or off. Ticking adds a "marked resolved" confirmed fact so the
 * Mentioned & Confirmed tracker and the clarity score follow; unticking removes it.
 */
export function toggleTodoItem(
  project: Pick<BriefProject, 'todoItems' | 'confirmedFacts' | 'iteration'>,
  todoId: string,
  done: boolean,
): Pick<BriefProject, 'todoItems' | 'confirmedFacts'> {
  const target = project.todoItems.find((t) => t.id === todoId)
  const todoItems = project.todoItems.map((t) => (t.id === todoId ? { ...t, done } : t))
  let confirmedFacts = project.confirmedFacts
  if (target && done && !confirmedFacts.some((f) => f.id === `manual-${todoId}`)) {
    confirmedFacts = [
      ...confirmedFacts,
      {
        id: `manual-${todoId}`,
        category: target.category,
        label: target.task,
        detail: 'Marked resolved by freelancer.',
        round: project.iteration,
      },
    ]
  } else if (!done) {
    confirmedFacts = confirmedFacts.filter((f) => f.id !== `manual-${todoId}`)
  }
  return { todoItems, confirmedFacts }
}
