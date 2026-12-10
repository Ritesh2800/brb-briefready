import type {
  BriefProject,
  MeetingSummary,
  MeetingSummaryFactInput,
  MeetingSummaryTodoInput,
  TrackerCategory,
  TrackerFact,
  TrackerTodo,
} from '@/types/brief'

const VALID_CATEGORIES = new Set<TrackerCategory>([
  'Goals & Audience',
  'Deliverables & Scope',
  'Timeline & Dates',
  'Constraints & Assets',
])

function normalizeCategory(value: unknown): TrackerCategory {
  if (typeof value === 'string' && VALID_CATEGORIES.has(value as TrackerCategory)) {
    return value as TrackerCategory
  }
  return 'Deliverables & Scope'
}

export function getProjectPairingCode(projectId: string): string {
  const clean = projectId.replace(/^proj-/i, '').trim().toUpperCase()
  return `CLF-${clean || 'BRIEF'}`
}

export function matchesPairingCode(projectId: string, pairingCode: string): boolean {
  const candidate = pairingCode.trim().toUpperCase()
  if (!candidate) return false
  return (
    candidate === projectId.trim().toUpperCase() ||
    candidate === getProjectPairingCode(projectId)
  )
}

export function normalizeIncomingMeetingSummary(raw: unknown): MeetingSummary | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const summaryText = typeof obj.summary === 'string' ? obj.summary.trim() : ''
  if (!summaryText) return null

  const rawFacts = Array.isArray(obj.newFacts) ? obj.newFacts : []
  const newFacts: MeetingSummaryFactInput[] = rawFacts
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f) => ({
      category: normalizeCategory(f.category),
      label: typeof f.label === 'string' && f.label.trim() ? f.label.trim() : 'Meeting detail',
      detail:
        typeof f.detail === 'string' && f.detail.trim()
          ? f.detail.trim()
          : 'Captured from live Meet conversation.',
      quote: typeof f.quote === 'string' && f.quote.trim() ? f.quote.trim() : undefined,
    }))

  const rawTodos = Array.isArray(obj.newTodos) ? obj.newTodos : []
  const newTodos: MeetingSummaryTodoInput[] = rawTodos
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t) => ({
      category: normalizeCategory(t.category),
      task:
        typeof t.task === 'string' && t.task.trim()
          ? t.task.trim()
          : 'Confirm open action item from meeting',
      severity: t.severity === 'missing' ? 'missing' : 'unclear',
      priority: t.priority === 'high' || t.priority === 'low' ? t.priority : 'medium',
      linkedQuote:
        typeof t.linkedQuote === 'string' && t.linkedQuote.trim()
          ? t.linkedQuote.trim()
          : undefined,
    }))

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `meet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt:
      typeof obj.createdAt === 'string' && obj.createdAt.trim()
        ? obj.createdAt.trim()
        : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    source: obj.source === 'call-end' ? 'call-end' : 'interval',
    transcriptCount:
      typeof obj.transcriptCount === 'number' && Number.isFinite(obj.transcriptCount)
        ? obj.transcriptCount
        : 0,
    summary: summaryText,
    newFacts,
    newTodos,
  }
}

export function mergeMeetingSummaryIntoProject(
  project: BriefProject,
  summary: MeetingSummary,
): BriefProject {
  const existingSummaries = project.meetingSummaries ?? []
  if (existingSummaries.some((s) => s.id === summary.id)) {
    return project
  }

  const existingFactLabels = new Set(
    project.confirmedFacts.map((f) => f.label.trim().toLowerCase()),
  )
  const mergedFacts: TrackerFact[] = [...project.confirmedFacts]
  summary.newFacts.forEach((fact, idx) => {
    const key = fact.label.trim().toLowerCase()
    if (existingFactLabels.has(key)) return
    existingFactLabels.add(key)
    mergedFacts.push({
      id: `meet-fact-${summary.id}-${idx}`,
      category: fact.category,
      label: fact.label,
      detail: fact.detail,
      quote: fact.quote,
      round: project.iteration,
    })
  })

  const existingTodoTasks = new Set(project.todoItems.map((t) => t.task.trim().toLowerCase()))
  const mergedTodos: TrackerTodo[] = [...project.todoItems]
  summary.newTodos.forEach((todo, idx) => {
    const key = todo.task.trim().toLowerCase()
    if (existingTodoTasks.has(key)) return
    existingTodoTasks.add(key)
    mergedTodos.push({
      id: `meet-todo-${summary.id}-${idx}`,
      category: todo.category,
      task: todo.task,
      severity: todo.severity,
      priority: todo.priority,
      done: false,
      linkedQuote: todo.linkedQuote,
      round: project.iteration,
    })
  })

  return {
    ...project,
    updatedAt: `Meet summary · ${summary.createdAt}`,
    confirmedFacts: mergedFacts,
    todoItems: mergedTodos,
    meetingSummaries: [summary, ...existingSummaries],
  }
}
