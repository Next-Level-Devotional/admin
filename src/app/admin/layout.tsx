import type { Metadata, Viewport } from 'next';

// The studio is only served on the admin address (see middleware.ts).
export const metadata: Metadata = {
  title: 'NDL Admin',
  description: 'Next Level Devotional administration',
  robots: { index: false, follow: false },
};

// The browser's own controls and the phone's top bar match the theme.
export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#08111e' },
  ],
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
