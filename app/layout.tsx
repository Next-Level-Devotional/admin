import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './globals.css';

export const metadata: Metadata = {
  title: 'NXT LEVEL Admin',
  description: 'Next Level Devotional administration dashboard',
  icons: {
    icon: '/brand/nld-icon-mark.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading request headers renders every page per request, which is what
  // lets Next.js stamp each response's scripts with that request's CSP nonce.
  headers();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
