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

With no configuration, the dashboard calls `http://localhost:3000`. To use a
different API, create `.env.local` (it is gitignored):

```bash
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_SUPPORT_EMAIL=support@example.com   # shown on /privacy
```

`NEXT_PUBLIC_*` values are compiled in at build time. Restart `npm run dev`
after you change them.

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
6-digit code. After that, it asks for a code at every sign-in. MFA sessions last
up to 12 hours.

Access tokens are kept only in memory, so reloading the page signs you out. This
is intentional.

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

- `NEXT_PUBLIC_API_URL`: the production API, for example `https://nld-backend-vwo7.onrender.com`
- `NEXT_PUBLIC_SUPPORT_EMAIL`: the support address shown on `/privacy`

On the backend, add the dashboard's Netlify URL to `CORS_ORIGINS`, or the
browser will block its API calls.

## Troubleshooting

- **"Failed to fetch" on sign-in:** the backend isn't running, or
  `NEXT_PUBLIC_API_URL` is wrong. The dashboard sidebar shows which API it is
  connected to.
- **CORS error in the console:** the backend's `CORS_ORIGINS` doesn't include
  this site's origin. Leave it empty locally.
- **Signed in but every request is rejected:** the account has no admin role,
  or MFA isn't complete. See the backend README.
- **Old API URL after you change `.env.local`:** restart `npm run dev`.
  Production needs a new deploy.

## Design

The dashboard uses the NXT LEVEL icon and brand palette. The brand pack has no
web font files, so the CSS uses the prescribed Montserrat and Plus Jakarta Sans
stacks with system fallbacks.
