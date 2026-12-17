'use client';

import { ArrowLeft, Check, Lock } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { longDate, passRequest, type PassOffer } from './pass-api';

type PassStatus = Omit<PassOffer, 'firstName'>;
type Session = { accessToken: string; name: string; email: string };
type SignedIn = { accessToken: string; member: { displayName: string; email: string } };

/** Tells the API this is the website, so the sign-in lives in a cookie, not the page. */
const WEB_CLIENT = { 'x-nld-client': 'web' };
/** How long before another code can be sent to the same address. */
const RESEND_AFTER_MS = 30_000;

let refreshing: Promise<SignedIn> | null = null;

/**
 * A new access token from the sign-in cookie; it fails when there is no
 * sign-in. Callers at the same moment share one request: each refresh
 * replaces the cookie, and the API ends the sign-in if an old one is reused.
 */
function refresh() {
  refreshing ??= passRequest<SignedIn>('/auth/refresh', { method: 'POST', headers: WEB_CLIENT, body: '{}' }).finally(
    () => {
      refreshing = null;
    },
  );
  return refreshing;
}

/**
 * Sign in with a code emailed to the app's address (no password), see
 * Devotion Premium, and pay for the next 30 days. The sign-in is kept in an
 * HttpOnly cookie like the app's: the page restores it when it opens, so a
 * member whose payment did not go through can come back and try again
 * without a new code. Sign out ends it.
 */
export default function PremiumAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<PassStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The address a code was sent to; the form then asks for the code. */
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  /** When a new code may be sent, and whether one was just sent again. */
  const [resendAt, setResendAt] = useState(0);
  const [resent, setResent] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [restoring, setRestoring] = useState(true);
  const [busy, setBusy] = useState(false);

  const authed = useCallback(
    (accessToken: string) => ({ ...WEB_CLIENT, authorization: `Bearer ${accessToken}` }),
    [],
  );

  const open = useCallback(
    async (login: SignedIn) => {
      const pass = await passRequest<PassStatus>('/me/pass', { headers: authed(login.accessToken) });
      setSession({ accessToken: login.accessToken, name: login.member.displayName, email: login.member.email });
      setStatus(pass);
    },
    [authed],
  );

  // Picks up a sign-in from an earlier visit.
  useEffect(() => {
    let active = true;
    refresh()
      .then((login) => (active ? open(login) : undefined))
      .catch(() => undefined)
      .finally(() => active && setRestoring(false));
    return () => {
      active = false;
    };
  }, [open]);

  // Counts down to "Send a new code".
  const waiting = codeSentTo !== null && now < resendAt;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  async function requestCode(email: string) {
    setBusy(true);
    setError(null);
    try {
      await passRequest('/auth/sign-in-code', { method: 'POST', body: JSON.stringify({ email }) });
      const sentAt = Date.now();
      setResent(codeSentTo === email);
      setCodeSentTo(email);
      setNow(sentAt);
      setResendAt(sentAt + RESEND_AFTER_MS);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not send a code. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void requestCode(String(new FormData(event.currentTarget).get('email') ?? '').trim());
  }

  function changeEmail() {
    setCodeSentTo(null);
    setResent(false);
    setError(null);
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code') ?? '').replace(/\D/g, '');
    setBusy(true);
    setError(null);
    try {
      await open(
        await passRequest<SignedIn>('/auth/sign-in-code/verify', {
          method: 'POST',
          headers: WEB_CLIENT,
          body: JSON.stringify({ email: codeSentTo, code }),
        }),
      );
      setCodeSentTo(null);
      setResent(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    if (session) {
      void passRequest('/auth/logout', { method: 'POST', headers: authed(session.accessToken), body: '{}' }).catch(
        () => undefined,
      );
    }
    setSession(null);
    setStatus(null);
  }

  async function pay() {
    if (!session) return;
    setBusy(true);
    setError(null);
    let login: SignedIn;
    try {
      // The page may have been open longer than an access token lasts.
      login = await refresh();
    } catch {
      setSession(null);
      setStatus(null);
      setError('Your sign-in has ended. Please sign in again to pay.');
      setBusy(false);
      return;
    }
    try {
      const { checkoutUrl } = await passRequest<{ checkoutUrl: string }>('/me/pass/checkout', {
        method: 'POST',
        headers: authed(login.accessToken),
        body: '{}',
      });
      window.location.assign(checkoutUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Payment could not be started. Please try again.');
      setBusy(false);
    }
  }

  if (restoring) {
    return (
      <p className="py-10 text-center text-sm text-[#5B6475]" role="status">
        Checking your account…
      </p>
    );
  }

  const alert = error ? <Notice tone="error">{error}</Notice> : null;

  if (codeSentTo && (!session || !status)) {
    return (
      <form onSubmit={(event) => void signIn(event)}>
        <button
          type="button"
          className="-ml-1 inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-sm font-semibold text-[#5B6475] hover:text-primary"
          onClick={changeEmail}
        >
          <ArrowLeft aria-hidden className="size-4" />
          Use another email
        </button>
        <h2 className="mt-4 text-2xl font-bold tracking-tight">Check your email</h2>
        <p className="mt-2 leading-7 text-[#5B6475]">
          If <span className="font-semibold text-primary">{codeSentTo}</span> has an account, we have sent it a 6-digit
          code. It works for 10 minutes.
        </p>
        <label className="mt-6 block text-sm font-semibold" htmlFor="code">
          Code
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          required
          autoFocus
          placeholder="000000"
          className={cn(FIELD, 'h-16 text-center font-display text-3xl font-extrabold tracking-[0.45em] placeholder:text-[#C9CED6]')}
        />
        {alert}
        <button className={BUTTON} disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="mt-5 text-sm leading-6 text-[#5B6475]" aria-live="polite">
          {resent ? 'We sent a new code. ' : 'No email? Check your spam folder, or check the address. '}
          {waiting ? (
            <span>You can send another in {Math.ceil((resendAt - now) / 1000)}s.</span>
          ) : (
            <button
              type="button"
              disabled={busy}
              className="font-semibold text-primary underline underline-offset-4 disabled:opacity-60"
              onClick={() => void requestCode(codeSentTo)}
            >
              Send a new code
            </button>
          )}
        </p>
      </form>
    );
  }

  if (!session || !status) {
    return (
      <form onSubmit={(event) => void sendCode(event)}>
        <h2 className="text-2xl font-bold tracking-tight">Sign in</h2>
        <p className="mt-2 leading-7 text-[#5B6475]">
          Enter the email you use in the Next Level Devotional app. We will email you a code, no password needed.
        </p>
        <label className="mt-6 block text-sm font-semibold" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          className={cn(FIELD, 'h-14 px-4 text-base placeholder:text-[#9AA1AD]')}
        />
        {alert}
        <button className={BUTTON} disabled={busy}>
          {busy ? 'Sending…' : 'Email me a code'}
        </button>
        <p className="mt-6 border-t border-[#E6E8EC] pt-5 text-sm leading-6 text-[#5B6475]">
          New here?{' '}
          <Link href="/#app" className="font-semibold text-primary underline underline-offset-4">
            Get the app
          </Link>{' '}
          and create your account first.
        </p>
      </form>
    );
  }

  const name = session.name.trim() || session.email;
  return (
    <div>
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary font-display text-lg font-extrabold text-white"
        >
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="truncate text-sm text-[#5B6475]">{session.email}</p>
        </div>
        <button
          type="button"
          className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-[#5B6475] hover:bg-[#F4F5F7] hover:text-primary"
          onClick={signOut}
        >
          Sign out
        </button>
      </div>

      {status.active ? (
        <Notice tone="success">
          Premium runs until {longDate(status.active.endsAt)}. Paying now adds {status.days} days after that.
        </Notice>
      ) : status.lastEndedAt ? (
        <Notice tone="neutral">Your Premium ended on {longDate(status.lastEndedAt)}.</Notice>
      ) : null}

      <div className="mt-6 rounded-2xl bg-[#F4F5F7] p-5">
        <p className="text-sm font-semibold text-[#5B6475]">{status.active ? 'Add 30 more days' : 'Devotion Premium'}</p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-5xl font-extrabold tracking-[-0.04em]">{status.price.label}</span>
          <span className="text-[#5B6475]">for {status.days} days</span>
        </p>
        <p className="mt-3 text-sm leading-6 text-[#5B6475]">
          Every devotion. One payment that never renews by itself, and the days you read stay yours.
        </p>
      </div>

      {alert}
      <button className={BUTTON} disabled={busy} onClick={() => void pay()}>
        {busy ? 'Opening the payment page…' : `Pay ${status.price.label}`}
      </button>
      <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-[#5B6475]">
        <Lock aria-hidden className="mt-1 size-3.5 shrink-0" />
        Payments are handled securely by Novac. Card details never reach Next Level Devotional.
      </p>
    </div>
  );
}

const FIELD =
  'mt-2 block w-full rounded-2xl border border-[#E6E8EC] bg-white text-primary outline-none transition-shadow focus:border-primary focus:ring-4 focus:ring-primary/10';

const BUTTON =
  'mt-5 flex h-14 w-full items-center justify-center rounded-full bg-primary text-base font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60';

/** A short message inside the card: an error, the active pass, or a pass that ended. */
function Notice({ tone, children }: { tone: 'error' | 'success' | 'neutral'; children: ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'mt-5 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm leading-6',
        tone === 'error' && 'bg-coral/10 text-[#B4232F]',
        tone === 'success' && 'bg-[hsl(var(--success-soft))] text-[hsl(var(--success))]',
        tone === 'neutral' && 'bg-[#F4F5F7] text-primary',
      )}
    >
      {tone === 'success' ? <Check aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={2.5} /> : null}
      {children}
    </p>
  );
}
