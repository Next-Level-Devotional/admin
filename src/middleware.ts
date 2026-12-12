import { NextResponse, type NextRequest } from 'next/server';

/**
 * Per-request Content-Security-Policy with a script nonce. Next.js reads the
 * nonce from the request's CSP header and applies it to its own scripts, so
 * only scripts this app emits can run ('strict-dynamic' lets them load
 * chunks). Injected or inline scripts from anywhere else are blocked.
 */
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== 'production';

  const policy = [
    "default-src 'self'",
    // React's dev overlay needs eval; production does not.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    // next/image and React style props use inline style attributes.
    "style-src 'self' 'unsafe-inline'",
    // Day banners and videos are admin-supplied HTTPS URLs (usually Cloudinary).
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "font-src 'self'",
    // All API traffic goes through same-origin /backend; dev adds HMR sockets.
    `connect-src 'self' https://bible.helloao.org${dev ? ' ws: wss:' : ''}`,
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: skip the API proxy, static assets and prefetches.
      source: '/((?!backend|api|_next/static|_next/image|favicon.ico|brand/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
