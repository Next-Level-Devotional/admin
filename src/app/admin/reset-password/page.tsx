'use client';

import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthShell } from '@/features/studio/sign-in';
import { type FormEvent, useEffect, useState } from 'react';

const API_BASE = '/backend';
const HEADERS = { 'content-type': 'application/json', 'x-nld-client': 'web' };
/** Admin sign-in needs at least this many characters. */
const MIN_PASSWORD_LENGTH = 12;

/** Posts JSON to the API and returns the body, or throws the API's own message. */
async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: HEADERS,
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new Error(
      `Could not reach the API (${error instanceof Error ? error.message : String(error)}).`,
    );
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Could not reach the API (${response.status}: ${text.slice(0, 200)}).`);
  }
  if (!response.ok) {
    const message = (data as { message?: unknown } | null)?.message;
    throw new Error(
      Array.isArray(message)
        ? message.join(' ')
        : typeof message === 'string'
          ? message
          : `Request failed (${response.status}).`,
    );
  }
  return data as T;
}

export default function ResetPasswordPage() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    // The token is in the URL fragment, which browsers never send to a server.
    const found = new URLSearchParams(window.location.hash.slice(1)).get('token');
    // Keep the token out of the address bar and history once it is read.
    window.history.replaceState(null, '', window.location.pathname);
    if (found) setToken(found);
    else setFailure('This link is missing its reset code. Open the link from your email again.');
    setReady(true);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setFailure('');
    if (password.length < MIN_PASSWORD_LENGTH) {
      setFailure(`Your password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setFailure('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await post('/auth/reset-password', { token, password });
      setDone(true);
      setToken(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setFailure(
        /invalid or expired/i.test(message)
          ? 'This link has expired or was already used. Ask an admin to send you a new one.'
          : message || 'Unable to change your password.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <div aria-busy={!ready}>
        {done ? (
          <div className="grid size-14 place-items-center rounded-xl bg-success-soft text-success">
            <CheckCircle2 className="size-7" />
          </div>
        ) : (
          <div className="grid size-14 place-items-center rounded-xl bg-muted text-foreground">
            <KeyRound className="size-7" />
          </div>
        )}
        <h2 className="mt-5 font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em]">
          {done ? 'Password changed' : 'Choose a new password'}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {done
            ? 'You have been signed out on every device. Sign in again with your new password.'
            : `Use at least ${MIN_PASSWORD_LENGTH} characters. Once you save it, you will be signed out everywhere and your old password stops working.`}
        </p>

        {failure && (
          <div role="alert" className="mt-6 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {failure}
          </div>
        )}

        {token && !done && (
          <form className="mt-8 grid gap-5" onSubmit={submit}>
            <div className="grid gap-2">
              <Label htmlFor="reset-password">New password</Label>
              <Input
                id="reset-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                maxLength={128}
                className="h-11"
                required
                autoFocus
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="reset-confirm">Confirm new password</Label>
              <Input
                id="reset-confirm"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                maxLength={128}
                className="h-11"
                required
              />
            </div>
            <Button type="submit" className="h-11 text-[15px] font-bold" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {busy ? 'Saving…' : 'Save new password'}
            </Button>
          </form>
        )}
        {ready && (done || !token) && (
          <Button asChild variant={done ? 'default' : 'outline'} className="mt-8 h-11 w-full">
            <a href="/">Go to sign-in</a>
          </Button>
        )}
      </div>
    </AuthShell>
  );
}
