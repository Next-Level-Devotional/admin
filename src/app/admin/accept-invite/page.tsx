'use client';

import { Loader2, MailOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthShell } from '@/features/studio/sign-in';
import { type FormEvent, useEffect, useState } from 'react';

const API_BASE = '/backend';
const HEADERS = { 'content-type': 'application/json', 'x-nld-client': 'web' };
type Invitation = {
  email: string;
  roleLabel: string;
  expiresAt: string;
  accountExists: boolean;
  minPasswordLength: number;
};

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

export default function AcceptInvitePage() {
  const [token, setToken] = useState<string | null>(null);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    // The token is in the URL fragment, which browsers never send to a server.
    const found = new URLSearchParams(window.location.hash.slice(1)).get('token');
    // Keep the token out of the address bar and history once it is read.
    window.history.replaceState(null, '', window.location.pathname);
    if (!found) {
      setFailure('This link is missing its invitation code. Open the link from your email again.');
      setLoading(false);
      return;
    }
    setToken(found);
    post<Invitation>('/admin-invitations/lookup', { token: found })
      .then(setInvitation)
      .catch((error: unknown) =>
        setFailure(error instanceof Error ? error.message : 'Unable to open this invitation.'),
      )
      .finally(() => setLoading(false));
  }, []);

  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !invitation) return;
    setFailure('');
    if (!invitation.accountExists && password !== confirmPassword) {
      setFailure('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await post('/admin-invitations/accept', {
        token,
        password,
        ...(invitation.accountExists ? {} : { displayName }),
      });
      // Sign straight in; the dashboard picks the session up from its cookie.
      await post('/auth/login', { email: invitation.email, password });
      window.location.replace('/');
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to accept the invitation.');
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <div aria-busy={loading}>
        <div className="grid size-14 place-items-center rounded-xl bg-muted text-foreground">
          <MailOpen className="size-7" />
        </div>
        <h2 className="mt-5 font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em]">
          {invitation ? 'You’re invited' : 'Invitation'}
        </h2>

        {invitation && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Join NDL Admin as <strong className="text-foreground">{invitation.roleLabel}</strong>.{' '}
            {invitation.accountExists
              ? 'You already have an account, so confirm it with your current password.'
              : `Create your sign-in below. Your password needs at least ${invitation.minPasswordLength} characters.`}
          </p>
        )}
        {loading && (
          <p role="status" className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Checking your invitation…
          </p>
        )}
        {failure && (
          <div role="alert" className="mt-6 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {failure}
          </div>
        )}

        {invitation && (
          <form className="mt-8 grid gap-5" onSubmit={accept}>
            <div className="grid gap-2">
              <Label htmlFor="invite-email">Email</Label>
              <Input id="invite-email" type="email" value={invitation.email} autoComplete="username" readOnly className="h-11 bg-muted/50" />
            </div>
            {!invitation.accountExists && (
              <div className="grid gap-2">
                <Label htmlFor="invite-name">Your name</Label>
                <Input
                  id="invite-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  autoComplete="name"
                  maxLength={161}
                  className="h-11"
                  required
                />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="invite-password">{invitation.accountExists ? 'Current password' : 'Choose a password'}</Label>
              <Input
                id="invite-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={invitation.accountExists ? 'current-password' : 'new-password'}
                minLength={invitation.minPasswordLength}
                maxLength={128}
                className="h-11"
                required
              />
            </div>
            {!invitation.accountExists && (
              <div className="grid gap-2">
                <Label htmlFor="invite-confirm">Confirm password</Label>
                <Input
                  id="invite-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={invitation.minPasswordLength}
                  maxLength={128}
                  className="h-11"
                  required
                />
              </div>
            )}
            <Button type="submit" className="h-11 text-[15px] font-bold" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {busy ? 'Setting up…' : 'Accept invitation'}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Expires {new Date(invitation.expiresAt).toLocaleString()}. The link works once.
            </p>
          </form>
        )}
        {!loading && !invitation && (
          <Button asChild variant="outline" className="mt-8 h-11 w-full">
            <a href="/">Go to sign-in</a>
          </Button>
        )}
      </div>
    </AuthShell>
  );
}
