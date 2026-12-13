# EG Aesthetics website concept

An independent en-GB demo of the Coventry facial and skin consultation service. The site is static and marked noindex. Booking links open the published Fresha menu.

## Local preview

Use Node 22 or later.

```sh
npm ci
npm run dev
```

Open [the local demo](http://127.0.0.1:4189/eg_aestetics/).

```sh
npm run check
npm run build
npx playwright install chromium
npm test
```

The production build is written to `dist/`. The GitHub Pages workflow uploads that directory after the Chromium and accessibility checks.
