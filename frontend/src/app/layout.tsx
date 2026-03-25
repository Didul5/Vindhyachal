import type { Metadata } from 'next'
import { Toaster } from 'react-hot-toast'
import { ThemeProvider } from '@/components/ThemeProvider'
import './globals.css'

export const metadata: Metadata = {
  title: 'Vindhyachal — AI Tutoring for Every Student',
  description: 'Virtual Intelligence Network for Delivering Holistic Youth Academic & Cognitive Help for Accelerated Learning. Built for rural India.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen">
        <ThemeProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              className: 'font-sans',
              style: {
                borderRadius: '12px',
                background: '#fff',
                color: '#2A2A2A',
                border: '1px solid #E8DFD0',
              },
            }}
          />
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
