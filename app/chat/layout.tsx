import type { Metadata } from 'next'

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vedhh-ai.workers.dev'
).replace(/\/$/, '')

export const metadata: Metadata = {
  title: 'Consult Chanakya — Strategic Counsel',
  description:
    'Consult Chanakya for Arthashastra-grounded strategic counsel, Chanakya Niti psychology, and Upanishadic discernment in real-world decisions.',
  keywords: [
    'Ask Chanakya',
    'Chanakya strategic counsel',
    'Arthashastra',
    'strategic advice',
    'ancient wisdom',
    'Chanakya counsel',
    'Kautilya',
  ],
  alternates: { canonical: `${SITE_URL}/chat` },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/chat`,
    title: 'Consult Chanakya — Strategic Counsel',
    description:
      'Get Arthashastra-grounded strategic counsel from Chanakya.',
    siteName: 'Vedhh',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Consult Chanakya — Strategic Counsel',
    description:
      'Receive strategic, Arthashastra-grounded counsel from Chanakya.',
  },
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return children
}
