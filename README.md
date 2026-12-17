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

In the `ndl-backend` folder (this starts its database too):

```bash
npm run start:dev
```

See the [`ndl-backend` README](../ndl-backend/README.md) for first-time setup.

### 3. (Optional) Configure environment

The browser never calls the API directly. It calls this site's own
`/backend/*` path, and Next.js forwards those requests to the API (see
`next.config.mjs`). With no configuration the target is `http://localhost:4100`,
where the backend's `npm run start:dev` serves it. To change it, copy the
example file to `.env.local` (it is gitignored) and edit it:

```bash
cp .env.example .env.local
```

| Variable                    | What it is                                         |
| --------------------------- | -------------------------------------------------- |
| `API_URL`                   | Where `/backend/*` is forwarded (the NDL API)      |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Support address shown on `/privacy`                |

These values are read at build time. Restart `npm run dev` after you change
them.

### 4. Start the dashboard

```bash
npm run dev
```

The dashboard runs at **<http://localhost:3001>**. To use another port, run
`npx next dev -p <port>`.

### 5. Sign in

Sign in with your admin account's email and password.

- Admin passwords must be at least 12 characters.
- Each sign-in sends a security alert email to the account.
- The session ends 12 hours after sign-in, then you sign in again.
- After 10 wrong passwords the account is locked for 15 minutes. Resetting the
  password unlocks it.

You stay signed in across reloads and tabs for up to 12 hours after signing
in. How the session works:

- The short-lived access token (15 minutes) is held in memory and renewed
  automatically before it expires.
- The refresh token is an `HttpOnly`, `SameSite=Strict` cookie. Page scripts
  can't read it, and other sites can't send it.
- Because requests go through `/backend` on this site, the cookie is
  first-party, so browsers that block third-party cookies (Safari) still work.
- Signing out revokes the session on the API and deletes the cookie.

### Planning devotions

Devotions are planned by date on a month calendar. Each day of a month holds
one devotion, which is released in the app at midnight on that date in the
month's time zone. A month shows in the app once at least one of its days is
published.

- **Today and later:** click a day to write it, save it as a draft, then
  publish it.
- **Days that have passed:** they can still be opened and read, but they can
  no longer be written, changed, published or removed. A past day with nothing
  written stays empty. The API enforces the same rule, so this cannot be
  bypassed from another client.

### Adding devotional days in bulk

On the plan, choose **Import days**. Upload a CSV file (from Excel,
Google Sheets or Numbers), paste rows copied from a spreadsheet, or upload a
JSON file. The dashboard checks every row and shows a preview before anything
is saved. The import page links to three files, also in `public/admin/templates/` (served on the admin address only):

- `devotional-days-example.csv`: three days filled in, showing the layout
- `devotional-days-template.csv`: the header plus rows for days 1 to 31
- `devotional-days-example.json`: the same example as JSON

Columns: `day` and `title` are required; `scripture`, `body`, `prayer`,
`reflection_prompt`, `youtube_url`, `image_url`, `video_url` and `release_at`
are optional. In `body`, each line in the cell becomes a paragraph (Alt+Enter
in Excel, Ctrl+Enter in Google Sheets). `release_at` is `2027-01-05` or
`2027-01-05 06:00` in your computer's time zone. Rows with only a day number
are skipped, and importing a day that already has content replaces it. Rows
for dates that have passed are flagged in the preview and not imported.

### Adding admins

Open **Team** in the sidebar. Only super admins can invite people or change
roles. Enter an email address and pick **Admin** (writes and publishes
devotions) or **Super admin** (also manages the team). The person gets an email,
sent through Resend (or printed as a `DEV MAIL` line in the backend terminal
during development when no Resend key is set), with a link to `/accept-invite`,
where they set their name and password and are signed straight in. The same
page lists pending invitations (**Resend** emails a new link, **Cancel** stops
it) and everyone's roles. There is always at least one super admin.

### Resetting another admin's password

Any admin can send another admin a password-reset email from the **Team**
page with **Reset password**. The link opens `/reset-password`, where they
choose a new password of at least 12 characters. The link works once and
expires after 24 hours.

## Pages

One app serves two sites, chosen by the address (see `src/middleware.ts`).
Nothing for staff is reachable on the public address: those pages answer
404 there.

**Admin address** (`admin.` + your domain; `admin.localhost:3001` locally).
These pages live under `src/app/admin/` and are served without the prefix:

| Route             | Who it's for   | What it does                                       |
| ----------------- | -------------- | -------------------------------------------------- |
| `/`               | Admins         | Plan, write and publish devotions; manage the team |
| `/accept-invite`  | Invited people | Accept an admin invitation and set a password      |
| `/reset-password` | Admins         | Choose a new password from a reset email           |
| `/templates/…`    | Admins         | Import templates (`public/admin/templates/`)       |

**Public address** (your domain; `localhost:3001` locally):

| Route             | Who it's for | What it does                                              |
| ----------------- | ------------ | --------------------------------------------------------- |
| `/`               | Public       | The website: today's devotion, the app and Premium        |
| `/premium`        | Members      | Sign in with an emailed code and pay for Premium          |
| `/pass`           | Members      | Pay page the app opens, and `/pass/return` after paying   |
| `/delete-account` | Public       | Account deletion request, as the app stores require       |

`/privacy` (the privacy policy, linked from the app and the stores) works on
both.

## Commands

| Command             | What it does                    |
| ------------------- | ------------------------------- |
| `npm run dev`       | Development server with hot reload |
| `npm run build`     | Production build                |
| `npm start`         | Serve the production build      |
| `npm run lint`      | Check the code with ESLint      |
| `npm run typecheck` | Typecheck the project           |

## Project layout

All code lives in `src/`. Pages are thin; the dashboard itself lives in
`src/features/studio/`.

```text
src/
├── app/                          Routes only (Next.js App Router)
│   ├── layout.tsx                Fonts, theme, toasts
│   ├── page.tsx                  The public home page
│   ├── globals.css               Colour tokens and base styles
│   ├── admin/                    The admin address: dashboard, accept-invite, reset-password
│   ├── premium/                  "/premium"
│   ├── pass/                     "/pass" and "/pass/return"
│   ├── privacy/                  "/privacy"
│   ├── delete-account/           "/delete-account"
│   ├── api/account-deletion/     Server route used by the deletion form
│   └── not-found.tsx
├── features/
│   ├── studio/                   The admin dashboard
│   │   ├── studio-app.tsx        Loading screen, sign-in or dashboard
│   │   ├── studio-provider.tsx   Session, data and every API action
│   │   ├── shell.tsx             Sidebar, phone tab bar, ⌘K search
│   │   ├── sign-in.tsx           Sign-in page (and the shared auth layout)
│   │   ├── studio-ui.tsx         Shared pieces: page headers, panels, empty states
│   │   ├── api.ts                Fetch helpers for the `/backend` proxy
│   │   ├── types.ts              API data types and role labels
│   │   └── views/                overview, plan (month calendar), plan-ui,
│   │                             day-editor, scripture-ui, import-dialog, team
│   └── account/                  Account deletion form
├── components/ui/                shadcn/ui components (button, dialog, …)
├── lib/
│   ├── utils.ts                  `cn()` class helper
│   ├── plan-dates.ts             Date keys and month helpers for the plan
│   ├── scripture.ts              KJV verse lookup for the day editor
│   └── devotion-import.ts        CSV/TSV/JSON parser for bulk day import
├── types/css.d.ts                Lets TypeScript accept CSS imports
└── middleware.ts                 Per-request Content-Security-Policy
public/
├── brand/                        Logo
└── admin/templates/              Example CSV/JSON files for bulk import (admin address only)
```

## Deployment

Build with `npm run build` on Node 22 and serve it with `npm start`, or deploy
it to any host that runs Next.js. Set these environment variables on the host
before building:

- `API_URL`: the production API, for example `https://api.your-domain.com`
  (`NEXT_PUBLIC_API_URL` also works). Rebuild after changing it.
- `NEXT_PUBLIC_SUPPORT_EMAIL`: the support address shown on `/privacy`

The backend needs no setting for this dashboard's address: it reads it from
each request, and team emails link back to it.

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
- **Signed in but every request is rejected:** the account has no admin role,
  or the role was granted after you signed in (sign in again). See the backend
  README.
- **Old API URL after you change `.env.local`:** restart `npm run dev`.
  Production needs a new deploy.

## Design

The dashboard is built with Tailwind CSS and [shadcn/ui](https://ui.shadcn.com)
components (in `src/components/ui/`, added with `npx shadcn@2.3.0 add <name>`).

- **Brand:** the colours and type come from the NXT LEVEL brand: midnight
  `#0B1F3B` for text and buttons, coral `#EF2D3D` as the only accent,
  Montserrat ExtraBold for headings and Plus Jakarta Sans for text (loaded with
  `next/font`, so no external font request is made). Light by default, with
  dark and system modes in the account menu. Colours are CSS variables in
  `src/app/globals.css`.
- **Calendar:** the plan is a month grid. Published days, drafts and the
  next day to write each have their own look; days that have passed are
  greyed out and open read-only.
- **Layout:** a sidebar on desktop; on phones, a bottom tab bar and a sticky
  save bar in the day editor.
- **Shortcuts:** press <kbd>⌘K</kbd> (or <kbd>Ctrl K</kbd>) to jump to any
  page or month, or to start an action.
- **Code:** see [Project layout](#project-layout).
