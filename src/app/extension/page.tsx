import type { Metadata } from 'next'

import { ExtensionClient } from './extension-client'

export const metadata: Metadata = {
  title: 'Clarifi side panel',
  description: 'Clarifi review of text sent from the Clarifi Chrome extension.',
  robots: { index: false, follow: false },
}

/**
 * Loaded inside the Clarifi Chrome extension's side panel (an iframe). The extension posts the
 * text the user selected on a page; this page runs the same review as the workspace and shows it
 * with the workspace's own components.
 */
export default function ExtensionPage() {
  return <ExtensionClient />
}
