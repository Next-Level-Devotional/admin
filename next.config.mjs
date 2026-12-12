// The API the `/backend/*` proxy forwards to. Read at build time.
const apiUrl = (
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4100'
).replace(/\/+$/, '');

const securityHeaders = [
  // Content-Security-Policy is set per request in middleware.ts (nonce-based).
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Shown in the dashboard; always the same URL the proxy forwards to.
  env: { NEXT_PUBLIC_API_URL: apiUrl },
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async rewrites() {
    // Same-origin proxy to the API, so the admin session cookie is
    // first-party and SameSite=Strict.
    return [{ source: '/backend/:path*', destination: `${apiUrl}/:path*` }];
  },
};

export default nextConfig;
