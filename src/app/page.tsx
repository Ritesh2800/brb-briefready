import type { Metadata } from 'next'

import { BASE_OPEN_GRAPH } from '@/lib/site'

import { ClientApp } from './client-app'

// Only the home page is canonical; the root layout supplies metadataBase and the shared tags.
export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: { ...BASE_OPEN_GRAPH, url: '/' },
}

export default function Home() {
  return <ClientApp />
}
