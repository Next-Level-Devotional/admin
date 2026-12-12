'use client';

import { useState, type FormEvent } from 'react';

export default function AccountDeletionForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/account-deletion', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          data?.message ?? 'We could not delete your account. Please try again.',
        );
      }
      setDone(true);
      setPassword('');
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'We could not delete your account. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="stack-form">
        <p className="alert success" role="status">
          Your account and personal data have been deleted. You can close this page.
        </p>
      </div>
    );
  }

  return (
    <form className="stack-form" onSubmit={handleSubmit}>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      <label>
        Email address
        <input
          autoComplete="username"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>
      <label>
        Password
        <input
          autoComplete="current-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </label>
      <label className="check-row">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          required
        />
        <span>I understand that this permanently deletes my account and cannot be undone.</span>
      </label>
      <button className="button primary wide" disabled={busy || !confirmed}>
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
    </form>
  );
}
