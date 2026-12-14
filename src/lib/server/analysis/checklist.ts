// Service-based decision checklist: the technical decisions a freelancer needs settled before quoting.
// Technical only on purpose: no budget, business goals, audience or approval questions, which are
// not the freelancer's to ask in a scoping message.
// The model must resolve each item with a verbatim quote or mark it missing; the server
// treats anything without a verified quote as missing. `detect` is the rules-only fallback.

import type { GuidedAnswers, TrackerCategory } from '@/types/brief'

export interface ChecklistItem {
  key: string
  category: TrackerCategory
  title: string
  /** What counts as "settled", shown to the model. */
  settledWhen: string
  priority: 'high' | 'medium' | 'low'
  question: (guided: GuidedAnswers) => string
  todo: (guided: GuidedAnswers) => string
  /** Fallback detector (rules mode): a regex that indicates the decision is stated. */
  detect: RegExp
}

const CORE: ChecklistItem[] = [
  {
    key: 'scope_items',
    category: 'Deliverables & Scope',
    title: 'Exact deliverables / page count',
    settledWhen: 'The client lists the concrete pages, screens or deliverables, or gives a number of them.',
    priority: 'high',
    question: () => 'Could you list every page, screen or deliverable you expect in this first version?',
    todo: () => 'Confirm the full list of pages / screens / deliverables in scope',
    detect: /\b\d+\s+(pages?|screens?|views?|templates?|deliverables?)\b/i,
  },
  {
    key: 'deadline',
    category: 'Timeline & Dates',
    title: 'Launch date / deadline',
    settledWhen: 'A calendar date, week or explicit duration for delivery is stated.',
    priority: 'high',
    question: () => 'What exact date do you need this delivered or live by?',
    todo: () => 'Lock the target launch date / deadline',
    detect: /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}[/.]\d{1,2}\b|\b\d+\s+(days?|weeks?|months?)\b/i,
  },
  {
    key: 'key_features',
    category: 'Deliverables & Scope',
    title: 'Key features & functionality',
    settledWhen:
      'The client names the concrete features or user actions it must support (forms, login, search, booking, payments, filters, dashboards...).',
    priority: 'high',
    question: () =>
      'Which features does it need to support (e.g. contact forms, login, search, booking, payments), and how should each one work?',
    todo: () => 'Confirm the feature list and how each feature should behave',
    detect: /\b(contact form|log ?in|sign[- ]?up|search|filter(s|ing)?|booking|checkout|cart|payments?|dashboard|admin panel|user accounts?|notifications?|chat|upload)\b/i,
  },
  {
    key: 'content_owner',
    category: 'Constraints & Assets',
    title: 'Who provides content & assets',
    settledWhen: 'It is stated who writes the copy / supplies images, logos or other content.',
    priority: 'medium',
    question: () => 'Will you provide the final text and images, or should content creation be part of my scope?',
    todo: () => 'Confirm who supplies copy, images and brand assets (and by when)',
    detect: /\b(we|i|our team|client)\b[^.]{0,40}\b(provide|supply|send|write|have)\b[^.]{0,40}\b(copy|content|text|photos?|images?|logo|assets?)\b|\b(copy|content|photos?|logo|assets?)\b[^.]{0,30}\b(is|are) ready\b/i,
  },
  {
    key: 'integrations',
    category: 'Constraints & Assets',
    title: 'Integrations & third-party tools',
    settledWhen:
      'Existing tools, services or APIs it must connect to (CRM, email, analytics, payments, calendars...) are named, or the client says none are needed.',
    priority: 'medium',
    question: () =>
      'Does it need to connect to any existing tools or services, such as a CRM, email marketing, analytics, payments or an API?',
    todo: () => 'List the third-party tools, services and APIs to integrate',
    detect: /\b(api|integrat\w*|crm|hubspot|salesforce|mailchimp|klaviyo|zapier|google analytics|ga4|stripe|paypal|razorpay|calendly|airtable|notion|firebase|supabase)\b/i,
  },
  {
    key: 'devices_browsers',
    category: 'Deliverables & Scope',
    title: 'Target devices & browsers',
    settledWhen: 'The devices, screen sizes or browsers it must work on are stated (desktop, mobile, tablet, specific browsers).',
    priority: 'low',
    question: () =>
      'Which devices and browsers must it work on (desktop, mobile, tablet), and should anything behave differently on mobile?',
    todo: () => 'Confirm target devices, screen sizes and browser support',
    detect: /\b(desktop|tablet|ipad|chrome|safari|firefox|edge|browsers?|breakpoints?|mobile[- ]first)\b/i,
  },
]

const WEB: ChecklistItem[] = [
  {
    key: 'hosting_platform',
    category: 'Constraints & Assets',
    title: 'Platform, hosting & domain',
    settledWhen: 'The platform / CMS / tech or who hosts it and owns the domain is stated.',
    priority: 'medium',
    question: () => 'Do you already have a domain and hosting, and is there a platform or CMS you want it built on?',
    todo: () => 'Confirm platform / CMS, hosting and domain ownership',
    detect: /\b(wordpress|webflow|framer|shopify|wix|squarespace|vercel|netlify|aws|hosting|domain|next\.?js|react)\b/i,
  },
]

const ECOMMERCE: ChecklistItem[] = [
  {
    key: 'catalog_payments',
    category: 'Deliverables & Scope',
    title: 'Products, payments & shipping',
    settledWhen: 'Number of products, payment provider or shipping rules are stated.',
    priority: 'medium',
    question: () => 'How many products will the store have, and which payment and shipping options do you need?',
    todo: () => 'Confirm product count, payment provider and shipping setup',
    detect: /\b\d+\s+(products?|skus?|items)\b|\b(stripe|paypal|razorpay|shipping|checkout)\b/i,
  },
]

const MOBILE: ChecklistItem[] = [
  {
    key: 'platforms',
    category: 'Deliverables & Scope',
    title: 'Target platforms',
    settledWhen: 'iOS / Android / web targets are stated.',
    priority: 'high',
    question: () => 'Should the app run on iOS, Android, or both? Is a web version needed too?',
    todo: () => 'Confirm target platforms (iOS / Android / web)',
    detect: /\b(ios|android|iphone|play store|app store|cross[- ]platform)\b/i,
  },
]

const BRAND: ChecklistItem[] = [
  {
    key: 'brand_formats',
    category: 'Deliverables & Scope',
    title: 'Brand deliverables & file formats',
    settledWhen: 'The brand pieces (logo variants, guidelines, stationery...) or file formats are stated.',
    priority: 'medium',
    question: () => 'Which brand pieces do you need (logo variants, colour palette, guidelines, templates) and in which formats?',
    todo: () => 'Confirm brand deliverables and final file formats',
    detect: /\b(logo|guidelines?|brand book|style guide|palette|typography|stationery|svg|png|ai file)\b/i,
  },
]

const COPY: ChecklistItem[] = [
  {
    key: 'word_count_voice',
    category: 'Deliverables & Scope',
    title: 'Word count & tone of voice',
    settledWhen: 'Number of pieces / word count or the tone of voice is stated.',
    priority: 'medium',
    question: () => 'Roughly how many pieces or words are needed, and is there a tone of voice to follow?',
    todo: () => 'Confirm word count / number of pieces and tone of voice',
    detect: /\b\d+\s*(words|articles?|posts?|pieces?)\b|\btone of voice\b/i,
  },
]

/**
 * Topics a freelancer's scoping questions must stay away from (money, business strategy, approvals).
 * The prompt already forbids them; this catches the odd model answer that asks anyway.
 */
const OFF_LIMITS =
  /\b(budget|price range|cost|costs|fees?|invoic\w*|revenue|profit|roi|target audience|business goals?|sign[- ]?off|final (say|approval)|approv(e|es|al|er)|decision[- ]?makers?|stakeholders?|revision rounds?|rounds? of revisions?)\b/i

/** True when a suggested client question is about budget, business or approvals rather than the work. */
export function isOffLimitsQuestion(...texts: string[]): boolean {
  return OFF_LIMITS.test(texts.join(' '))
}

/** Checklist for this freelancer's services (core items always included). */
export function buildChecklist(services: string[], discipline: string): ChecklistItem[] {
  const s = new Set(services.map((x) => x.toLowerCase()))
  const d = discipline.toLowerCase()
  const items = [...CORE]
  const has = (...names: string[]) => names.some((n) => s.has(n.toLowerCase()))
  if (has('Marketing Websites', 'Web / SaaS UI', 'Landing Pages', 'Shopify / E-commerce') || /web|no-code/.test(d)) items.push(...WEB)
  if (has('Shopify / E-commerce')) items.push(...ECOMMERCE)
  if (has('Mobile Apps')) items.push(...MOBILE)
  if (has('Brand Identity') || /brand/.test(d)) items.push(...BRAND)
  if (/copy|content/.test(d)) items.push(...COPY)
  return items
}
