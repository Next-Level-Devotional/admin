'use client';

import { useCallback, useState, type FormEvent } from 'react';
import { longDate, passRequest, type PassOffer } from './pass-api';

type PassStatus = Omit<PassOffer, 'firstName'>;
type Session = { accessToken: string; name: string; email: string };

/** Tells the API this is the website, so the sign-in lives in a cookie, not the page. */
const WEB_CLIENT = { 'x-nld-client': 'web' };

/**
 * Sign in with a code emailed to the app's address (no password), see
 * Devotion Premium, and pay for the next 30 days. The session only lives in this page: it ends on
 * sign-out and before the member leaves for Novac.
 */
export default function PremiumAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<PassStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The address a code was sent to; the form then asks for the code. */
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const authed = useCallback(
    (accessToken: string) => ({ ...WEB_CLIENT, authorization: `Bearer ${accessToken}` }),
    [],
  );

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    setBusy(true);
    setError(null);
    try {
      await passRequest('/auth/sign-in-code', { method: 'POST', body: JSON.stringify({ email }) });
      setCodeSentTo(email);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not send a code. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code') ?? '').replace(/\D/g, '');
    setBusy(true);
    setError(null);
    try {
      const login = await passRequest<{ accessToken: string; member: { displayName: string; email: string } }>(
        '/auth/sign-in-code/verify',
        { method: 'POST', headers: WEB_CLIENT, body: JSON.stringify({ email: codeSentTo, code }) },
      );
      const pass = await passRequest<PassStatus>('/me/pass', { headers: authed(login.accessToken) });
      setSession({ accessToken: login.accessToken, name: login.member.displayName, email: login.member.email });
      setStatus(pass);
      setCodeSentTo(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const signOut = (accessToken: string) =>
    passRequest('/auth/logout', { method: 'POST', headers: authed(accessToken), body: '{}' }).catch(() => undefined);

  async function pay() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const { checkoutUrl } = await passRequest<{ checkoutUrl: string }>('/me/pass/checkout', {
        method: 'POST',
        headers: authed(session.accessToken),
        body: '{}',
      });
      await signOut(session.accessToken);
      window.location.assign(checkoutUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Payment could not be started. Please try again.');
      setBusy(false);
    }
  }

  if (codeSentTo && (!session || !status)) {
    return (
      <form className="stack-form" onSubmit={(event) => void signIn(event)}>
        <p className="muted">
          If {codeSentTo} has an account, we have emailed it a 6-digit code. It works for 10 minutes.
        </p>
        <label>
          Code
          <input
            name="code"
            className="code-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            autoFocus
          />
        </label>
        {error && <p className="alert error" role="alert">{error}</p>}
        <button className="button primary wide" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="muted small">
          No email?{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setCodeSentTo(null);
              setError(null);
            }}
          >
            Use another address or send a new code
          </button>
        </p>
      </form>
    );
  }

  if (!session || !status) {
    return (
      <form className="stack-form" onSubmit={(event) => void sendCode(event)}>
        <p className="muted">Enter the email you use in the Next Level Devotional app. We will email you a code.</p>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        {error && <p className="alert error" role="alert">{error}</p>}
        <button className="button primary wide" disabled={busy}>
          {busy ? 'Sending…' : 'Email me a code'}
        </button>
        <p className="muted small">New here? Create your account in the app first.</p>
      </form>
    );
  }

  return (
    <div className="stack-form">
      <p className="muted small">
        Signed in as {session.email}.{' '}
        <button
          type="button"
          className="underline"
          onClick={() => {
            void signOut(session.accessToken);
            setSession(null);
            setStatus(null);
          }}
        >
          Sign out
        </button>
      </p>
      {status.active ? (
        <p className="alert success" role="status">
          Premium runs until {longDate(status.active.endsAt)}. Paying now adds {status.days} days after that.
        </p>
      ) : status.lastEndedAt ? (
        <p className="alert error">Your Premium ended on {longDate(status.lastEndedAt)}.</p>
      ) : null}
      <div className="pass-price">
        <span className="pass-amount">{status.price.label}</span>
        <span className="muted small">
          for {status.days} days of every devotion. One payment; it never renews by itself, and the days you read stay
          yours.
        </span>
      </div>
      {error && <p className="alert error" role="alert">{error}</p>}
      <button className="button primary wide" disabled={busy} onClick={() => void pay()}>
        {busy ? 'Opening the payment page…' : `Pay ${status.price.label}`}
      </button>
      <p className="muted small">Payments are handled securely by Novac. Card details never reach Next Level Devotional.</p>
    </div>
  );
}
