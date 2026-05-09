import type { Metadata } from 'next'
import { DM_Sans, Lora } from 'next/font/google'
import './globals.css'

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
})

const lora = Lora({
  subsets: ['latin'],
  variable: '--font-lora',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Firmly — Write client replies with clarity and confidence',
  description: 'The easiest way to reply to difficult clients. Paste the message. Get a confident reply in seconds.',
  openGraph: {
    title: 'Firmly',
    description: 'The easiest way to reply to difficult clients.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${lora.variable}`} style={{ fontFamily: 'var(--font-dm-sans), system-ui, sans-serif' }} suppressHydrationWarning>
      <head>
        {/* Apply theme before first paint to avoid flash */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem('theme');if(t!=='light'){document.documentElement.setAttribute('data-theme','dark')}}catch(e){document.documentElement.setAttribute('data-theme','dark')}` }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  )
}
