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

  const target = routeFor(request);
  const response = target
    ? NextResponse.rewrite(target, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

/** Pages both addresses serve. Everything else for staff (sign-in, invites,
 * password resets, import templates) lives under /admin and the admin address. */
const SHARED = ['/privacy'];

/** The admin address starts with "admin.": admin.localhost in development, admin.<domain> live. */
const isAdminHost = (request: NextRequest) => (request.headers.get('host') ?? '').startsWith('admin.');

/**
 * One app, two sites. On the admin address every page is the studio's,
 * served from /admin. On the public address the studio does not exist.
 */
function routeFor(request: NextRequest): URL | null {
  const { pathname } = request.nextUrl;
  const inAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  if (isAdminHost(request)) {
    if (inAdmin || SHARED.includes(pathname)) return null;
    const url = request.nextUrl.clone();
    url.pathname = pathname === '/' ? '/admin' : `/admin${pathname}`;
    return url;
  }
  if (!inAdmin) return null;
  // No such page: Next.js answers with the 404 page.
  const url = request.nextUrl.clone();
  url.pathname = '/not-public';
  return url;
}

export const config = {
  matcher: [
    {
      // Pages and the admin's import templates (prefetches too, so they
      // reach the right site): skip the API proxy and public assets.
      source: '/((?!backend|api|_next/static|_next/image|favicon.ico|brand/).*)',
    },
  ],
};
