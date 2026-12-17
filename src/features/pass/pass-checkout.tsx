'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_LINK, passRequest, type PassOffer } from './pass-api';

/**
 * The page the app opens: it starts a Novac checkout for the member at once
 * and sends them to Novac's payment page. Pay appears only if that fails.
 */
export default function PassCheckout() {
  const token = useSearchParams().get('token') ?? '';
  const [offer, setOffer] = useState<PassOffer | null>(null);
  const [error, setError] = useState<string | null>(token ? null : 'Open this page from the app: tap Get on Devotion Premium.');
  const [busy, setBusy] = useState(Boolean(token));
  // Each start makes a payment record; React may run effects twice in development.
  const started = useRef(false);

  const pay = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const { checkoutUrl } = await passRequest<{ checkoutUrl: string }>('/pass/checkout', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      window.location.assign(checkoutUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Payment could not be started. Please try again.');
      setBusy(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    // The price is only shown while the page waits; checkout does not need it.
    passRequest<PassOffer>(`/pass/offer?token=${encodeURIComponent(token)}`)
      .then(setOffer)
      .catch(() => undefined);
    void pay();
  }, [token, pay]);

  if (busy) {
    return (
      <div className="stack-form">
        <p className="muted" role="status">
          {offer ? `Taking you to Novac to pay ${offer.price.label} for ${offer.days} days…` : 'Taking you to Novac to pay…'}
        </p>
        <p className="muted small">Payments are handled securely by Novac. Card details never reach Next Level Devotional.</p>
      </div>
    );
  }

  return (
    <div className="stack-form">
      {error && <p className="alert error" role="alert">{error}</p>}
      {token && (
        <button className="button primary wide" onClick={() => void pay()}>
          {offer ? `Pay ${offer.price.label}` : 'Try again'}
        </button>
      )}
      <a className="button secondary wide" href={APP_LINK}>Back to the app</a>
    </div>
  );
}
