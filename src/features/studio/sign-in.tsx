'use client';

import Image from 'next/image';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useStudio } from '@/features/studio/studio-provider';

/** Layout shared by the sign-in and invitation pages. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-card lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <main className="flex flex-col px-6 pb-10 pt-[calc(env(safe-area-inset-top)+2rem)] sm:px-12 lg:px-16 lg:py-12">
        <div className="flex items-center gap-2.5">
          <Image src="/brand/nld-icon-mark.svg" alt="" width={32} height={32} className="rounded-[7px]" priority />
          <span className="font-display text-base font-extrabold tracking-[-0.01em]">NDL Admin</span>
        </div>
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-12">{children}</div>
        <p className="text-xs text-muted-foreground">Next Level Devotional</p>
      </main>

      <aside aria-hidden="true" className="relative hidden overflow-hidden bg-[#0B1F3B] text-white lg:flex lg:flex-col lg:justify-end lg:p-16">
        {/* Thirty days, rising: the stacked bars of the mark, turned into the journey. */}
        <div className="absolute inset-x-16 bottom-[42%] top-16 flex items-end gap-[6px]">
          {Array.from({ length: 30 }, (_, index) => (
            <span
              key={index}
              className={index === 20 ? 'flex-1 rounded-[3px] bg-[#EF2D3D]' : 'flex-1 rounded-[3px] bg-white/[0.09]'}
              style={{ height: `${18 + index * 2.8}%` }}
            />
          ))}
        </div>
        <div className="relative max-w-[440px]">
          <p className="font-display text-[40px] font-extrabold leading-[1.05] tracking-[-0.025em]">
            Every day, written with care.
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-white/65">
            Plan each day’s devotion and publish it to the app.
          </p>
        </div>
      </aside>
    </div>
  );
}

export function SignIn() {
  const { signIn, busy, signInError } = useStudio();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await signIn(email.trim(), password)) setPassword('');
  }

  return (
    <AuthShell>
      <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em]">Sign in</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">Use your admin email and password.</p>

      {signInError && (
        <div role="alert" className="mt-6 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {signInError}
        </div>
      )}

      <form onSubmit={submit} className="mt-8 grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11"
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-11 pr-11"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              className="absolute right-0.5 top-0.5 grid size-10 place-items-center rounded-md text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
        <Button type="submit" className="h-11 text-[15px]" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  );
}
