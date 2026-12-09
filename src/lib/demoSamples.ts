// Three deliberately vague client messages for the landing-page demo, with hand-written answers.
// Tapping a sample runs it through the real model like a typed message; these answers are the
// fallback when the model call fails or only the rules engine answers.
//
// Each answer is written as a short spec and expanded by buildAnalysis() into exactly the shape
// the analysis pipeline returns (linked review cards, highlights, to-dos, questions), so the
// workspace components render it the same way as a real result.

import type { DemoAnalysis } from '@/lib/demoApi'
import type {
  DraftQuestion,
  ReviewItem,
  TextHighlight,
  TrackerCategory,
  TrackerFact,
  TrackerTodo,
} from '@/types/brief'

type Priority = DraftQuestion['priority']

interface SampleSpec {
  confirmed: { category: TrackerCategory; title: string; explanation: string; quote: string }[]
  unclear: {
    category: TrackerCategory
    title: string
    explanation: string
    quote: string
    question: string
    priority: Priority
  }[]
  missing: {
    category: TrackerCategory
    title: string
    explanation: string
    task: string
    question: string
    priority: Priority
  }[]
  intro: string
  closing: string
}

export interface DemoSample {
  id: string
  label: string
  /** Brief title shown on the review board. */
  title: string
  text: string
  analysis: DemoAnalysis
}

const MAX_QUESTIONS = 7
const PRIORITY_WEIGHT = { high: 0, medium: 1, low: 2 } as const

/** Mirrors the pipeline's Builder (src/lib/server/analysis/pipeline.ts) for round 0. */
function buildAnalysis(text: string, spec: SampleSpec): DemoAnalysis {
  let n = 0
  const id = (prefix: string) => `${prefix}-0-${++n}`
  const highlights: TextHighlight[] = []
  const reviewItems: ReviewItem[] = []
  const confirmedFacts: TrackerFact[] = []
  const todoItems: TrackerTodo[] = []
  const questions: DraftQuestion[] = []

  const highlight = (quote: string, status: TextHighlight['status'], reviewId: string, reason: string) => {
    const start = text.indexOf(quote)
    if (start < 0) throw new Error(`Demo sample quote not found in its message: "${quote}"`)
    highlights.push({ id: id('hl'), start, end: start + quote.length, text: quote, status, reviewId, reason })
  }

  const question = (textQ: string, priority: Priority, reason: string, category: TrackerCategory) => {
    const qId = id('q')
    questions.push({ id: qId, priority, question: textQ, reason, included: true, category })
    return qId
  }

  for (const c of spec.confirmed) {
    const reviewId = id('rev')
    const factId = id('fact')
    reviewItems.push({
      id: reviewId,
      status: 'confirmed',
      category: c.category,
      title: c.title,
      quote: c.quote,
      explanation: c.explanation,
      round: 0,
      suggestedQuestion: `Could you confirm the details of "${c.quote}"?`,
      factId,
    })
    confirmedFacts.push({ id: factId, category: c.category, label: c.title, detail: c.explanation, quote: c.quote, round: 0 })
    highlight(c.quote, 'confirmed', reviewId, c.explanation)
  }

  for (const u of spec.unclear) {
    const reviewId = id('rev')
    const todoId = id('todo')
    const questionId = question(u.question, u.priority, `Unclear wording: "${u.quote}"`, u.category)
    reviewItems.push({
      id: reviewId,
      status: 'unclear',
      category: u.category,
      title: u.title,
      quote: u.quote,
      explanation: u.explanation,
      round: 0,
      suggestedQuestion: u.question,
      questionId,
      todoId,
    })
    todoItems.push({
      id: todoId,
      category: u.category,
      task: `Clarify "${u.quote}": ${u.title}`,
      severity: 'unclear',
      priority: u.priority,
      done: false,
      linkedQuote: u.quote,
      round: 0,
    })
    highlight(u.quote, 'unclear', reviewId, u.explanation)
  }

  for (const m of spec.missing) {
    const reviewId = id('rev')
    const todoId = id('todo')
    const questionId = question(m.question, m.priority, `Missing: ${m.title}`, m.category)
    reviewItems.push({
      id: reviewId,
      status: 'missing',
      category: m.category,
      title: m.title,
      explanation: `${m.explanation} To be confirmed.`,
      round: 0,
      suggestedQuestion: m.question,
      questionId,
      todoId,
    })
    todoItems.push({
      id: todoId,
      category: m.category,
      task: m.task,
      severity: 'missing',
      priority: m.priority,
      done: false,
      round: 0,
    })
  }

  return {
    highlights: highlights.sort((a, b) => a.start - b.start),
    reviewItems,
    confirmedFacts,
    todoItems,
    questions: [...questions]
      .sort((a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority])
      .map((q, i) => ({ ...q, included: i < MAX_QUESTIONS })),
    draftIntro: spec.intro,
    draftClosing: spec.closing,
    // Not a model run: leave the engine unset so the board doesn't claim an AI review.
    analysisEngine: null,
    analysisMeta: {},
  }
}

function sample(meta: Omit<DemoSample, 'analysis'>, spec: SampleSpec): DemoSample {
  return { ...meta, analysis: buildAnalysis(meta.text, spec) }
}

export const DEMO_SAMPLES: DemoSample[] = [
  sample(
    {
      id: 'bakery-site',
      label: 'Bakery website, fast and cheap',
      title: 'Bakery Website',
      text: 'Hi! I need a website for my bakery. Something modern and clean, like the big brands have. Can you get it done fast? Budget is tight but we want it to look premium.',
    },
    {
      confirmed: [
        {
          category: 'Deliverables & Scope',
          title: 'A website for the bakery',
          explanation: 'The client wants a website for their bakery business.',
          quote: 'a website for my bakery',
        },
        {
          category: 'Goals & Audience',
          title: 'Modern, clean visual style',
          explanation: 'The look should be modern and clean.',
          quote: 'modern and clean',
        },
      ],
      unclear: [
        {
          category: 'Timeline & Dates',
          title: 'Deadline',
          explanation: '"Fast" has no date attached, so the schedule cannot be planned.',
          quote: 'get it done fast',
          question: 'What date would you like the site live by, and is anything driving that date (an opening, a season)?',
          priority: 'high',
        },
        {
          category: 'Constraints & Assets',
          title: 'Budget',
          explanation: '"Tight" but "premium", with no number to scope against.',
          quote: 'Budget is tight',
          question: 'What budget range are you working with? Even a rough range helps me suggest the right scope.',
          priority: 'high',
        },
        {
          category: 'Goals & Audience',
          title: 'Style references',
          explanation: '"Like the big brands" does not name any brand or example.',
          quote: 'like the big brands have',
          question: 'Could you share 2 or 3 websites you like the look of?',
          priority: 'medium',
        },
      ],
      missing: [
        {
          category: 'Deliverables & Scope',
          title: 'Pages',
          explanation: 'No pages are listed.',
          task: 'Confirm the list of pages (menu, about, location, contact)',
          question: 'Which pages do you need? For example: home, menu, about, location and contact.',
          priority: 'high',
        },
        {
          category: 'Deliverables & Scope',
          title: 'Online ordering',
          explanation: 'Not said whether customers should order or pay online.',
          task: 'Confirm whether online ordering or payments are needed',
          question: 'Should customers be able to order or pay online, or is the site for information only?',
          priority: 'high',
        },
        {
          category: 'Constraints & Assets',
          title: 'Content and photos',
          explanation: 'Nobody is named for the photos, menu and text.',
          task: 'Confirm who provides photos, menu and text',
          question: 'Will you provide the photos, menu and text, or should those be part of my work?',
          priority: 'medium',
        },
        {
          category: 'Constraints & Assets',
          title: 'Domain and hosting',
          explanation: 'Not mentioned.',
          task: 'Confirm domain name and hosting',
          question: 'Do you already have a domain name and hosting?',
          priority: 'low',
        },
      ],
      intro:
        "Thanks so much for reaching out! A modern, premium-feeling site for your bakery sounds like a great project. To give you an accurate quote and timeline, could you help me with a few details?",
      closing: "Once I have these, I'll send a clear scope, price and timeline. Looking forward to it!",
    },
  ),
  sample(
    {
      id: 'dog-walker-app',
      label: 'App like Uber, for dog walkers',
      title: 'Dog Walking App',
      text: 'We want to build an app like Uber but for dog walkers. Owners book a walker nearby and pay in the app. How much would that cost and how long would it take?',
    },
    {
      confirmed: [
        {
          category: 'Goals & Audience',
          title: 'On-demand booking of nearby walkers',
          explanation: 'Dog owners book a walker close to them.',
          quote: 'Owners book a walker nearby',
        },
        {
          category: 'Deliverables & Scope',
          title: 'In-app payments',
          explanation: 'Owners pay for walks inside the app.',
          quote: 'pay in the app',
        },
      ],
      unclear: [
        {
          category: 'Deliverables & Scope',
          title: 'Which Uber-style features',
          explanation: '"Like Uber" could mean live GPS tracking, ratings, instant matching or dynamic pricing.',
          quote: 'an app like Uber',
          question:
            'Which Uber-style features matter most for launch: live GPS tracking of the walk, ratings, instant matching, or in-app chat?',
          priority: 'high',
        },
        {
          category: 'Constraints & Assets',
          title: 'Budget',
          explanation: 'The client is asking for a price, with no budget of their own.',
          quote: 'How much would that cost',
          question: 'Is there a budget range you have in mind, even roughly?',
          priority: 'medium',
        },
        {
          category: 'Timeline & Dates',
          title: 'Launch date',
          explanation: 'The client is asking how long it takes, with no target date.',
          quote: 'how long would it take',
          question: 'Is there a launch date or event you are aiming for?',
          priority: 'medium',
        },
      ],
      missing: [
        {
          category: 'Deliverables & Scope',
          title: 'Platforms',
          explanation: 'iPhone, Android, web, or all three is not said.',
          task: 'Confirm platforms (iOS, Android, web)',
          question: 'Should it run on iPhone, Android, or both? Do you also need a website?',
          priority: 'high',
        },
        {
          category: 'Deliverables & Scope',
          title: 'Walker onboarding',
          explanation: 'Sign-up, background checks and approval for walkers are not described.',
          task: 'Confirm how walkers sign up and get approved',
          question: 'How do walkers join: is there an application, background check, or approval step?',
          priority: 'high',
        },
        {
          category: 'Constraints & Assets',
          title: 'Walker payouts and commission',
          explanation: 'How walkers get paid and what the platform keeps is not said.',
          task: 'Confirm walker payouts and platform commission',
          question: 'How do walkers get paid, and does the platform take a commission per walk?',
          priority: 'medium',
        },
        {
          category: 'Goals & Audience',
          title: 'Launch market',
          explanation: 'No city or region is named.',
          task: 'Confirm the launch city or region',
          question: 'Which city or area are you launching in first?',
          priority: 'medium',
        },
        {
          category: 'Constraints & Assets',
          title: 'Branding and design',
          explanation: 'Not said whether a logo and brand exist.',
          task: 'Confirm existing branding or design scope',
          question: 'Do you have a logo and brand colours, or should design be part of the project?',
          priority: 'low',
        },
      ],
      intro:
        'Thanks for sharing the idea! An on-demand dog-walking app is a fun one, and I can definitely help. Apps "like Uber" can range from a few weeks to many months of work, so a few answers will let me give you a realistic price and timeline:',
      closing: "With these, I'll map out a first version that's quick to launch and a list of what can come after.",
    },
  ),
  sample(
    {
      id: 'brand-pop',
      label: 'Branding refresh that "pops"',
      title: 'Brand Refresh',
      text: "Can you refresh our branding? It feels a bit dated. Just make it pop more, you know what I mean. We'd like to see some ideas soon.",
    },
    {
      confirmed: [
        {
          category: 'Deliverables & Scope',
          title: 'Refresh of the existing brand',
          explanation: 'The client wants their current branding updated.',
          quote: 'refresh our branding',
        },
        {
          category: 'Goals & Audience',
          title: 'Reason: the brand feels dated',
          explanation: 'The current look feels out of date.',
          quote: 'It feels a bit dated',
        },
      ],
      unclear: [
        {
          category: 'Goals & Audience',
          title: 'What "pop" means',
          explanation: 'Brighter colours, bolder type and a new logo are each a different job.',
          quote: 'make it pop more',
          question: 'What should change: the logo, colours, fonts, or all of them? Is anything off-limits?',
          priority: 'high',
        },
        {
          category: 'Timeline & Dates',
          title: 'Date for first ideas',
          explanation: '"Soon" has no date for first concepts or the final brand.',
          quote: 'see some ideas soon',
          question: 'When would you like to see first ideas, and when does the final brand need to be ready?',
          priority: 'high',
        },
        {
          category: 'Goals & Audience',
          title: 'Shared taste',
          explanation: '"You know what I mean" assumes a style that has not been described.',
          quote: 'you know what I mean',
          question: "Are there 2 or 3 brands (in any industry) whose look you'd love yours to feel closer to?",
          priority: 'medium',
        },
      ],
      missing: [
        {
          category: 'Deliverables & Scope',
          title: 'Deliverables',
          explanation: 'Logo, palette, fonts, guidelines or templates are not listed.',
          task: 'Confirm the list of brand deliverables',
          question: 'What do you need at the end: just the logo and colours, or full brand guidelines and templates too?',
          priority: 'high',
        },
        {
          category: 'Constraints & Assets',
          title: 'Current brand files',
          explanation: 'No files or links to the existing brand.',
          task: 'Collect the current logo and brand files',
          question: "Could you send your current logo and brand files, or a link to where they're used?",
          priority: 'medium',
        },
        {
          category: 'Goals & Audience',
          title: 'Audience',
          explanation: 'Who the brand needs to appeal to is not said.',
          task: 'Confirm the target audience',
          question: 'Who are your main customers, and has that changed since the brand was created?',
          priority: 'medium',
        },
        {
          category: 'Constraints & Assets',
          title: 'Budget and approvals',
          explanation: 'No budget, decision-maker or revision rounds are mentioned.',
          task: 'Confirm budget, approver and revision rounds',
          question: 'Who will give final approval, and is there a budget range I should work within?',
          priority: 'low',
        },
      ],
      intro:
        'Thanks for getting in touch! Giving a dated brand fresh energy is one of my favourite kinds of project. "Pop" can mean quite different things, so a few quick questions will make sure my first ideas hit the mark:',
      closing: "Once I have these, I'll come back with a short plan and timeline for the first concepts.",
    },
  ),
]
