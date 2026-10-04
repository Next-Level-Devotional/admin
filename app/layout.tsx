import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NXT LEVEL Admin',
  description: 'Next Level Devotional administration dashboard',
  icons: {
    icon: '/brand/nld-icon-mark.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
