# Baby Santa

Baby Santa is a quiet, single-page clock with an accurate local-time display and a Pomodoro countdown. Its interface is intentionally limited to the clock, timer, and a small settings dialog.

## Run locally

Requirements: Node.js 18 or newer and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (by default, <http://127.0.0.1:5173/>). Keep the dev server running while using the app.

## Features

- Local time shown in the device's timezone, refreshed on real second boundaries and corrected when returning to the tab.
- Pomodoro countdown based on an absolute end timestamp, so it remains accurate when the tab is in the background.
- Adjustable focus duration and 12/24-hour clock format in Settings; preferences are stored locally.
- Installable PWA with offline support after the app has been visited once.

## Data and backups

Clock format and focus duration are stored in this browser's local storage. The clock and countdown are calculated locally; the app has no account or backend. Clearing browser storage resets those preferences.

The countdown resets when the page is reloaded.

## Production build

```sh
npm run build
npm run preview
```

The static site is generated in `dist/`. Deploy that directory to any static host, such as Vercel or Netlify. Set `VITE_SITE_URL` to the canonical public origin before building (for example, `https://example.com`) so canonical and Open Graph URLs point to the deployed site. The Vite configuration also generates the service worker and web app manifest.

## Project structure

```text
public/             Static favicon and crawler rules
src/
  SimpleApp.tsx     Local clock, Pomodoro timer, and settings
  SimpleFocus.css   Minimal responsive clock-page styling
  components/Logo.tsx
                    Santa-hat mark used in the header and clock
  main.tsx          React entry point
index.html          SEO metadata and app mount point
vite.config.ts      Vite and PWA configuration
```
