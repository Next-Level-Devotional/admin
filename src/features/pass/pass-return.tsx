'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { APP_LINK, longDate, passRequest } from './pass-api';

type Result = { status: 'pending' | 'successful' | 'failed' | 'abandoned' | 'reversed'; endsAt: string | null };
/** Novac can take a few seconds to settle a payment. */
const TRIES = 10;
const WAIT_MS = 3000;

/** Where Novac sends the member after paying: checks the payment, then back to the app. */
export default function PassReturn() {
  const reference = useSearchParams().get('reference') ?? '';
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(reference ? null : 'This page needs a payment reference.');

  useEffect(() => {
    if (!reference) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const check = async (attempt: number) => {
      try {
        const next = await passRequest<Result>('/pass/confirm', { method: 'POST', body: JSON.stringify({ reference }) });
        if (!active) return;
        setResult(next);
        if (next.status === 'pending' && attempt < TRIES) timer = setTimeout(() => void check(attempt + 1), WAIT_MS);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'We could not check this payment.');
      }
    };
    void check(1);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [reference]);

  if (error) {
    return (
      <div className="stack-form">
        <p className="alert error" role="alert">{error}</p>
        <a className="button secondary wide" href={APP_LINK}>Back to the app</a>
      </div>
    );
  }
  if (!result || result.status === 'pending') {
    return (
      <div className="stack-form">
        <p className="muted" role="status">
          {result ? 'Your bank is still confirming the payment. This page updates by itself.' : 'Checking your payment…'}
        </p>
        {result && <a className="button secondary wide" href={APP_LINK}>Back to the app</a>}
      </div>
    );
  }
  if (result.status === 'successful') {
    return (
      <div className="stack-form">
        <p className="alert success" role="status">
          Payment received. Devotion Premium runs until {result.endsAt ? longDate(result.endsAt) : 'the end of its 30 days'}.
        </p>
        <a className="button primary wide" href={APP_LINK}>Open the app</a>
      </div>
    );
  }
  return (
    <div className="stack-form">
      <p className="alert error" role="alert">
        The payment did not go through, and you have not been charged.
      </p>
      {/* Members who paid on the website are still signed in there. */}
      <a className="button primary wide" href="/premium">Try again</a>
      <a className="button secondary wide" href={APP_LINK}>Back to the app</a>
    </div>
  );
}
