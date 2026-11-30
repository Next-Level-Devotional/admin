import { NextResponse } from 'next/server';

const configuredApiUrl = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
const API_URL = configuredApiUrl ? configuredApiUrl.replace(/\/$/, '') : '';

const attempts = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_KEYS = 10_000;
const BACKEND_TIMEOUT_MS = 10_000;
let lastPruneAt = 0;

function pruneAttempts(now: number) {
  for (const [key, times] of attempts) {
    const recent = times.filter((at) => now - at < RATE_LIMIT_WINDOW_MS);
    if (recent.length === 0) attempts.delete(key);
    else attempts.set(key, recent);
  }
  while (attempts.size > RATE_LIMIT_MAX_KEYS) {
    const oldestKey = attempts.keys().next().value;
    if (oldestKey === undefined) break;
    attempts.delete(oldestKey);
  }
}

function isRateLimited(key: string) {
  const now = Date.now();
  if (
    now - lastPruneAt >= RATE_LIMIT_WINDOW_MS ||
    attempts.size >= RATE_LIMIT_MAX_KEYS
  ) {
    pruneAttempts(now);
    lastPruneAt = now;
  }
  const recent = (attempts.get(key) ?? []).filter(
    (at) => now - at < RATE_LIMIT_WINDOW_MS,
  );
  if (recent.length >= 5) {
    attempts.set(key, recent);
    return true;
  }
  recent.push(now);
  attempts.set(key, recent);
  return false;
}

async function fetchBackend(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKEND_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readJson(response: Response) {
  const text = await response.text();
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function revokeSession(accessToken: string) {
  try {
    await fetchBackend(`${API_URL}/auth/logout`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${accessToken}`,
      },
      body: '{}',
    });
  } catch {}
}

export async function POST(request: Request) {
  if (!API_URL) {
    return NextResponse.json(
      { message: 'Account deletion is not configured right now. Please try again later.' },
      { status: 500 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: 'Invalid request.' }, { status: 400 });
  }

  const record =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {};
  const email =
    typeof record.email === 'string' ? record.email.trim().toLowerCase() : '';
  const password = typeof record.password === 'string' ? record.password : '';
  if (!email || !password || password.length > 128) {
    return NextResponse.json(
      { message: 'Enter your email address and password.' },
      { status: 400 },
    );
  }

  const clientKey =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (isRateLimited(`${clientKey}:${email}`)) {
    return NextResponse.json(
      { message: 'Too many attempts. Please wait a moment and try again.' },
      { status: 429 },
    );
  }

  try {
    const loginResponse = await fetchBackend(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const login = await readJson(loginResponse);
    if (!loginResponse.ok) {
      if (loginResponse.status === 401) {
        return NextResponse.json(
          { message: 'Those details could not be confirmed.' },
          { status: 401 },
        );
      }
      if (loginResponse.status === 429) {
        return NextResponse.json(
          { message: 'Too many attempts. Please wait a moment and try again.' },
          { status: 429 },
        );
      }
      return NextResponse.json(
        { message: 'We could not verify your account right now. Please try again.' },
        { status: 502 },
      );
    }

    const accessToken =
      login && typeof login.accessToken === 'string' ? login.accessToken : null;
    if (!accessToken) {
      return NextResponse.json(
        {
          message:
            'This account needs an extra verification step. Please delete it from Profile in the app instead.',
        },
        { status: 400 },
      );
    }

    const deleteResponse = await fetchBackend(`${API_URL}/me/account`, {
      method: 'DELETE',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ password }),
    });
    if (!deleteResponse.ok) {
      await revokeSession(accessToken);
      if (deleteResponse.status === 401) {
        return NextResponse.json(
          { message: 'Those details could not be confirmed.' },
          { status: 401 },
        );
      }
      if (deleteResponse.status === 429) {
        return NextResponse.json(
          { message: 'Too many attempts. Please wait a moment and try again.' },
          { status: 429 },
        );
      }
      return NextResponse.json(
        { message: 'We could not delete your account. Please try again.' },
        { status: 502 },
      );
    }

    return NextResponse.json({
      message: 'Your account and personal data have been deleted.',
    });
  } catch {
    return NextResponse.json(
      { message: 'We could not complete deletion right now. Please try again.' },
      { status: 502 },
    );
  }
}
