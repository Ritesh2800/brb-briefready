'use client'

import dynamic from 'next/dynamic'

// The BriefReady UI (liquid glass, localStorage, window sizing) is browser-only,
// so it is rendered on the client; auth/session data comes from /api/me.
const App = dynamic(() => import('@/App'), { ssr: false })

export function ClientApp() {
  return <App />
}
