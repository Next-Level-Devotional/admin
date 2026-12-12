// Requests go through this site's own `/backend` path, which next.config.mjs
// proxies to the API. Keeping them same-origin lets the session's refresh
// token live in an HttpOnly, SameSite=Strict cookie that scripts cannot read.
export const API_BASE = '/backend';
export const API_DISPLAY_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4100').replace(
  /\/$/,
  '',
);
// Tells the API to use the refresh cookie instead of returning the token.
export const CLIENT_HEADERS = { 'x-nld-client': 'web' } as const;
// Renew the 15-minute access token a minute before it expires.
export const ACCESS_TOKEN_RENEW_MS = 14 * 60 * 1000;

export function errorMessage(data: unknown, fallback: string) {
  if (data && typeof data === 'object' && 'message' in data) {
    const message = (data as { message: unknown }).message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(' ');
  }
  return fallback;
}

/**
 * Reads an API response without ever failing on a non-JSON body. The API
 * always answers in JSON, so a plain-text body (such as "Internal Server
 * Error") comes from the /backend proxy and means the API could not be
 * reached. The error then names the status, the body and the API address.
 */
export async function readResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const status = `${response.status} ${response.statusText}`.trim();
    const body = text.trim().slice(0, 200);
    const detail = body && body !== response.statusText ? `${status}: ${body}` : status;
    throw new Error(
      response.status >= 500
        ? `Could not reach the API at ${API_DISPLAY_URL} (${detail}). Check that the backend is running.`
        : `The API returned an unexpected response (${detail}).`,
    );
  }
}

/** fetch() that turns a network failure into an error naming the API address. */
export async function fetchApi(input: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not reach the API at ${API_DISPLAY_URL} (${reason}).`);
  }
}

export const describe = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;
