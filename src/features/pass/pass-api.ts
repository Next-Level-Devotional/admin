/** Calls to the API through this site's /backend proxy. */
export async function passRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/backend${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
      cache: 'no-store',
    });
  } catch {
    throw new Error('You appear to be offline. Check your connection and try again.');
  }
  const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok || !data) {
    throw new Error(data?.message ?? 'Something went wrong. Please try again.');
  }
  return data;
}

export type PassOffer = {
  firstName: string | null;
  active: { startsAt: string; endsAt: string } | null;
  lastEndedAt: string | null;
  price: { currency: 'NGN' | 'USD'; amountMinor: number; label: string };
  days: number;
};

export const longDate = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Opens the app; the phone asks to switch to it. */
export const APP_LINK = 'nld://';
