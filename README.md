# NDL Web

Next.js admin dashboard for the Next Level Devotional platform. It talks to the
API in `ndl-backend`.

## Run locally

```bash
# in ndl-backend
npm run start:dev

# in ndl-web
npm install
npm run dev
```

The web administration app runs at `http://localhost:3001` (Next.js will select the next available port if needed). It signs in through the backend and calls the protected editorial and store-product APIs. Configure `NEXT_PUBLIC_API_URL` at build time if the backend is not at `http://localhost:3000`. Access tokens remain in browser memory and require signing in again after a reload; the app does not persist credentials or tokens in browser storage.

The dashboard supports edition creation, day-by-day content editing, publication scheduling, store-product mappings, TOTP MFA enrollment/login, report triage/actions, and reflection moderation. Each draft day can include an optional HTTPS YouTube video link; the video itself remains hosted on YouTube, and the mobile reader opens the link in the YouTube app or browser. Administrative decisions include an audit reason and are recorded by the API.

The web admin uses the supplied NXT LEVEL icon and brand palette. The brand
pack does not include web font files, so the CSS uses its prescribed Montserrat
and Plus Jakarta Sans stacks with system fallbacks.

## Deploy

`netlify.toml` builds with `npm run build` and publishes `.next` through the
Next.js runtime plugin.
