import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans, Space_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '600', '700'],
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  weight: ['400', '500', '600'],
});

const spaceMono = Space_Mono({
  subsets: ['latin'],
  variable: '--font-code',
  weight: ['400', '700'],
});

export const metadata: Metadata = {
  title: 'AgentScope — AI Agent Observability & Evidence Verification',
  description:
    'Trace AI support agents, verify claims against real tool outputs, and catch fake successes before customers do.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${inter.variable} ${spaceMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#FFFFFF] text-[#111111] font-body antialiased selection:bg-[#E0F2FE] selection:text-[#111111]"
      >
        {children}
      </body>
    </html>
  );
}
