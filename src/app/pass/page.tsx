import type { Metadata } from 'next';
import Image from 'next/image';
import { Suspense } from 'react';
import PassCheckout from '@/features/pass/pass-checkout';

export const metadata: Metadata = {
  title: 'Devotion Premium — NXT LEVEL',
  description: 'Get 30 days of Next Level Devotional.',
  robots: { index: false },
};

export default function PassPage() {
  return (
    <main className="login-shell">
      <section className="login-card">
        <Image className="brand-mark" src="/brand/nld-icon-mark.svg" alt="NXT LEVEL" width={46} height={46} priority />
        <p className="eyebrow">NEXT LEVEL DEVOTIONAL</p>
        <h1>Devotion Premium</h1>
        <Suspense fallback={<p className="muted">Loading…</p>}>
          <PassCheckout />
        </Suspense>
      </section>
    </main>
  );
}
