import type { Metadata } from 'next';
import { DM_Sans, DM_Serif_Display, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  weight: ['400', '500', '700'],
});

const dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  variable: '--font-dm-serif',
  weight: ['400'],
  style: ['normal', 'italic'],
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'AgentScope — AI Agent Reliability & Lie Detector',
  description:
    'Observe, verify, and evaluate AI support agents with evidence-backed verdicts.',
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
      className={`${dmSans.variable} ${dmSerif.variable} ${plusJakarta.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#FFFFEB] text-[#1A1A1A] font-body antialiased selection:bg-[#F0D7FF] selection:text-[#1A1A1A]"
      >
        {children}
      </body>
    </html>
  );
}
