import type { Metadata } from 'next';
import Image from 'next/image';
import { Suspense } from 'react';
import PassReturn from '@/features/pass/pass-return';

export const metadata: Metadata = {
  title: 'Payment — NXT LEVEL',
  robots: { index: false },
};

export default function PassReturnPage() {
  return (
    <main className="login-shell">
      <section className="login-card">
        <Image className="brand-mark" src="/brand/nld-icon-mark.svg" alt="NXT LEVEL" width={46} height={46} priority />
        <p className="eyebrow">NEXT LEVEL DEVOTIONAL</p>
        <h1>Your payment</h1>
        <Suspense fallback={<p className="muted">Checking your payment…</p>}>
          <PassReturn />
        </Suspense>
      </section>
    </main>
  );
}
