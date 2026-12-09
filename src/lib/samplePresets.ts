// Sample client requests for the composer's "Try sample" pills and the tutorial's "Fill sample" step.
// Text only: the real analysis reads uploaded files, so presets don't pretend to attach any.

export interface SamplePreset {
  id: string
  label: string
  clientName: string
  title: string
  text: string
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'preset-modern-site',
    label: '"Modern website quickly"',
    clientName: 'Maya Lin · Northbound Studio',
    title: 'Northbound Marketing Website',
    text: `Hey! We need you to build a modern website quickly for our architecture studio Northbound. We definitely need a Home page, a Projects portfolio grid, and a Contact form that forwards leads to hello@northbound.co. Keep the layout simple and clean, and make sure it works smoothly on mobile. Would love to launch ASAP before our spring showcase if possible!`,
  },
  {
    id: 'preset-saas-mvp',
    label: 'SaaS Dashboard MVP',
    clientName: 'Devon Ortiz · PulseMetric',
    title: 'PulseMetric Analytics MVP',
    text: `Hi there — looking for a product designer to redesign our SaaS analytics dashboard and onboarding flow. Right now users say the app feels cluttered. We want a sleek, intuitive UI in Figma with light mode only, plus a responsive billing settings view and export-to-CSV button. Timeline is tight (thinking around 4 weeks), and we already have a logo and brand palette ready to share. Let's keep things flexible on extra screens if needed.`,
  },
  {
    id: 'preset-ecom-refresh',
    label: 'Boutique Store Refresh',
    clientName: 'Sienna Patel · Kora Botanicals',
    title: 'Kora Botanicals Storefront',
    text: `Hello! Our skincare store on Shopify needs a fresh homepage, product detail page, and cart drawer before our summer drop. We have 18 SKUs and want customers to filter by skin concern. Brand colors and product photos are ready, though we still need someone to help tighten the product descriptions. Hoping to get started soon with a reasonable budget.`,
  },
]
