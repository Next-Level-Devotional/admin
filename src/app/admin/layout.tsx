import type { Metadata } from 'next';

// The studio is only served on the admin address (see middleware.ts).
export const metadata: Metadata = {
  title: 'NDL Admin',
  description: 'Next Level Devotional administration',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
