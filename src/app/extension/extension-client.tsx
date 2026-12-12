'use client'

import dynamic from 'next/dynamic'

// Like the main app: the liquid-glass UI is browser-only, so the panel renders on the client.
const ExtensionPanel = dynamic(() => import('@/components/ExtensionPanel'), { ssr: false })

export function ExtensionClient() {
  return <ExtensionPanel />
}
