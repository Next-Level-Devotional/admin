# NDL Web

Next.js admin dashboard for Next Level Devotional. It also hosts the public
privacy policy and account-deletion pages. It talks to the API in
[`ndl-backend`](../ndl-backend).

**Stack:** Next.js 14 (App Router) · React 18 · TypeScript

## Prerequisites

- **Node.js 22** (see `.nvmrc`; with nvm run `nvm use`)
- The backend running locally. See the [`ndl-backend` README](../ndl-backend/README.md).
- An account with an admin role, to sign in to the dashboard. The backend README
  explains how under "Create your first admin".

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Start the backend

In the `ndl-backend` folder:

```bash
npm run db:up && npm run start:dev
```

### 3. (Optional) Configure environment

The browser never calls the API directly. It calls this site's own
`/backend/*` path, and Next.js forwards those requests to the API (see
`next.config.mjs`). With no configuration the target is `http://localhost:3000`.
To change it, create `.env.local` (it is gitignored):

```bash
API_URL=http://localhost:3000                  # where /backend/* is forwarded
NEXT_PUBLIC_SUPPORT_EMAIL=support@example.com  # shown on /privacy
```

These values are read at build time. Restart `npm run dev` after you change
them.

### 4. Start the dashboard

```bash
npm run dev
```

The API already uses port 3000, so Next.js moves to the next free port, usually
**<http://localhost:3001>**. The terminal prints the exact URL. To always use
the same port:

```bash
npx next dev -p 3001
```

### 5. Sign in

Sign in with your admin account. The first time, the dashboard asks you to add
an authenticator app (Google Authenticator, 1Password and similar) and enter a
6-digit code. It then shows **10 recovery codes once**: copy or download them
and keep them somewhere safe. After that, it asks for a code at every sign-in.

If you lose your authenticator, choose **"Lost your authenticator? Use a
recovery code"** at the code step. Each code works once, and you get an email
whenever one is used. To see how many you have left, or to replace them
(for example after using a few), open **Recovery codes** in the sidebar.
Replacing them needs a current authenticator code, and the old codes stop
working.

After 10 failed attempts (wrong password or wrong codes) the account is
locked for 15 minutes. Resetting the password unlocks it.

You stay signed in across reloads and tabs for up to 12 hours after entering
your code. How the session works:

- The short-lived access token (15 minutes) is held in memory and renewed
  automatically before it expires.
- The refresh token is an `HttpOnly`, `SameSite=Strict` cookie. Page scripts
  can't read it, and other sites can't send it.
- Because requests go through `/backend` on this site, the cookie is
  first-party, so browsers that block third-party cookies (Safari) still work.
- Signing out revokes the session on the API and deletes the cookie.

## Pages

| Route             | Who it's for | What it does                                        |
| ----------------- | ------------ | --------------------------------------------------- |
| `/`               | Admins       | Editions, day content, publishing, store products, moderation |
| `/privacy`        | Public       | Privacy policy, linked from the mobile app and the stores |
| `/delete-account` | Public       | Account deletion request, as the app stores require |

## Commands

| Command             | What it does                    |
| ------------------- | ------------------------------- |
| `npm run dev`       | Development server with hot reload |
| `npm run build`     | Production build                |
| `npm start`         | Serve the production build      |
| `npm run typecheck` | Typecheck the project           |

## Deployment

The dashboard deploys to **Netlify** using `netlify.toml`. Netlify runs
`npm run build` on Node 22 and uses `@netlify/plugin-nextjs`.

In the Netlify site settings, set these environment variables:

- `API_URL`: the production API, for example `https://nld-backend-vwo7.onrender.com`
  (`NEXT_PUBLIC_API_URL` also works). Redeploy after changing it.
- `NEXT_PUBLIC_SUPPORT_EMAIL`: the support address shown on `/privacy`

On the backend, set `CORS_ORIGINS` to the dashboard's URL, for example
`https://nextleveldevotional.netlify.app`. In production the API refuses
dashboard sign-in from any origin not on that list.

Every page is served with security headers. `next.config.mjs` sets HSTS,
`X-Frame-Options`, `nosniff` and the referrer and permissions policies.
`middleware.ts` sets a per-request Content-Security-Policy: scripts only run
if they carry that request's nonce, which Next.js adds to its own scripts, so
injected scripts are blocked. Because of the nonce, pages render per request
instead of being pre-built.

If you add a third-party script, analytics, font CDN or embed (such as a
YouTube player), add its origin to the matching directive in `middleware.ts`,
or the browser will block it.

## Troubleshooting

- **Sign-in fails with a 5xx or "Failed to fetch":** the backend isn't running,
  or `API_URL` is wrong.
- **"Request origin is not allowed" or "Browser sessions are not configured":**
  the backend's `CORS_ORIGINS` doesn't include this site's origin. Leave it
  empty locally.
- **Signed in but every request is rejected:** the account has no admin role,
  or MFA isn't complete. See the backend README.
- **Old API URL after you change `.env.local`:** restart `npm run dev`.
  Production needs a new deploy.

## Design

The dashboard uses the NXT LEVEL icon and brand palette. The brand pack has no
web font files, so the CSS uses the prescribed Montserrat and Plus Jakarta Sans
stacks with system fallbacks.
