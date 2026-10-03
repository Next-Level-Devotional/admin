import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NLD Admin',
  description: 'Next Level Devotional administration dashboard',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
