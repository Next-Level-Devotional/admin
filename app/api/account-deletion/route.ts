import { NextResponse } from 'next/server';

const API_URL = (
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:3000'
).replace(/\/$/, '');

const attempts = new Map<string, number[]>();

function isRateLimited(key: string) {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((at) => now - at < 60_000);
  if (recent.length >= 5) {
    attempts.set(key, recent);
    return true;
  }
  recent.push(now);
  attempts.set(key, recent);
  return false;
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
    await fetch(`${API_URL}/auth/logout`, {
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
    const loginResponse = await fetch(`${API_URL}/auth/login`, {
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

    const deleteResponse = await fetch(`${API_URL}/me/account`, {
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
