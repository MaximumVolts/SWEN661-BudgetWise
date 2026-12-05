# Lighthouse audit and performance work: Pace for the web

The deployed site, https://maximumvolts.github.io/SWEN661-BudgetWise/, scores **100** in all four Lighthouse categories, on mobile and desktop. The target was 90+.

| | Performance | Accessibility | Best Practices | SEO |
| --- | --- | --- | --- | --- |
| Mobile (emulated Moto G Power, slow 4G) | **100** | **100** | **100** | **100** |
| Desktop | **100** | **100** | **100** | **100** |

**Mobile:**

![Lighthouse scores, mobile: Performance 100, Accessibility 100, Best Practices 100, SEO 100](lighthouse/mobile-scores.png)

**Desktop:**

![Lighthouse scores, desktop: Performance 100, Accessibility 100, Best Practices 100, SEO 100](lighthouse/desktop-scores.png)

The full reports are [lighthouse/mobile.report.html](lighthouse/mobile.report.html) and [lighthouse/desktop.report.html](lighthouse/desktop.report.html). Open them in a browser.

## How it was run

Lighthouse 13 (the engine behind Chrome DevTools' Lighthouse panel) audited the live site in Google Chrome with its default settings: the mobile preset, and the desktop preset (`--preset=desktop`). It audits the page a visitor lands on, which is sign-in, since nobody is signed in.

To repeat it in Chrome DevTools:
1. Open the site in a **private window**, so extensions and an existing install don't affect the result.
2. Press F12 and open the **Lighthouse** panel.
3. Tick Performance, Accessibility, Best Practices and SEO, choose Mobile or Desktop, then **Analyze page load**.

From the command line:

```sh
npx lighthouse https://maximumvolts.github.io/SWEN661-BudgetWise/ --view                    # mobile
npx lighthouse https://maximumvolts.github.io/SWEN661-BudgetWise/ --preset=desktop --view   # desktop
```

## Before and after

| | Before | After |
| --- | --- | --- |
| Scores (mobile and desktop) | 100 / 100 / 100 / **60** | 100 / 100 / 100 / **100** |
| Total download, first visit | 370 KiB | **187 KiB** |
| Icon font | 348 KiB TTF (171 KiB sent) | **7.7 KiB** WOFF2 |
| Main JavaScript chunk (gzip) | 178 KiB | **159 KiB** |
| Mobile: First / Largest Contentful Paint | 0.8 s / 0.8 s | 0.8 s / 0.8 s |
| Mobile: Total Blocking Time | 30 ms | **0 ms** |
| Cumulative Layout Shift | 0 | 0 |

The only failing audit before was SEO's "Page is blocked from indexing": the page had `<meta name="robots" content="noindex">`. It was there on the idea that a finance app shouldn't be indexed. But the public page is only the app and its sign-in screen; everyone's data stays in their own browser and is never on the site. So it was removed.

## Optimizations

### Image optimization: WebP, at the sizes they're shown

The site's only images are the app icons; the logo inside the app is inline SVG. `web/scripts/make-icons.mjs` draws them all from one source, `web/public/icons/icon.svg`, rendering in Chromium so they match what browsers draw. Each is made at exactly the size it's shown:

| Icon | Size | WebP | PNG (fallback) |
| --- | --- | --- | --- |
| App icon | 192 × 192 | **1.9 KB** | 4.3 KB |
| App icon | 512 × 512 | **4.5 KB** | 15.0 KB |
| Maskable (Android) | 512 × 512 | **4.5 KB** | 15.0 KB |
| Apple touch icon (iOS only takes PNG) | 180 × 180 | | 3.9 KB |
| Favicon | any size | SVG, 0.4 KB | 32 × 32, 0.7 KB |

- **The manifest** lists the WebP icons first, so browsers that support WebP (all current ones) use them. PNG follows as the fallback.
- **The page** uses the SVG favicon, sharp at any size, with a 32 px PNG fallback. The touch icon is the correct 180 px.
- **WebP quality** is lossy at 90%. That's visually identical for flat art, and 55–70% smaller than PNG; lossless WebP was larger than PNG because of the smoothed edges.

### Code splitting for routes

Every feature's pages are their own chunk, loaded when a route is first opened. This uses React Router's `lazy`, in `web/src/views/router.tsx`. A first visit downloads only the sign-in pages (3.4 KB gzipped) on top of the main chunk.

| Chunk (gzip) | Size | Routes |
| --- | --- | --- |
| `auth` | 3.4 KB | sign in, create account, reset password, onboarding, connect bank |
| `home` | 3.4 KB | Home, Accounts, Add account |
| `transactions` | 2.7 KB | Transactions, a transaction |
| `spending` | 1.5 KB | Spending, a category |
| `budgets` | 3.0 KB | Budgets, a budget, budget form, manage |
| `bills` | 3.7 KB | Bills, a bill, bill form |
| `tools` | 3.7 KB | Goals, Cash flow, expected income, Trends |
| `comparison` | 3.6 KB | Monthly Comparison |
| `account` | 4.8 KB | Notifications, Settings, Profile, Statements |

Components shared by several pages (charts, form fields, money) become small chunks of their own, so no page downloads another page's code. The service worker caches every chunk, so routes open instantly, and offline, after the first visit.

### Lazy loading for heavy components

The two heavy parts of the app are now loaded only when they're needed, and cut down where possible:

- **The SQLite engine**: about 20 KB of JavaScript (gzipped) plus 688 KB of WebAssembly. It loads with a dynamic `import('sql.js')` when the database is first opened, not with the page (`web/src/platform/browserDatabase.ts`). The sign-in screen draws without it.
- **The icon font**: Pace uses 156 of Material Icons' 2,234 icons. At build time, the `iconFont()` plugin in `web/vite.config.ts` finds every icon name used in `src/` and `web/src/`, and keeps only those glyphs, as WOFF2. That's 7.7 KB instead of 348 KB. Development still uses the whole font.
- **Charts**: in a chunk of their own (1.6 KB), loaded only by the pages that draw them (Home, Spending, Cash flow).
- **Dialogs and panels** (the choice sheets, prompts, Customize, keyboard shortcuts, the More drawer): rendered only while they're open.

### Bundle size analysis

`npm run web:analyze` builds the app and writes **`web/dist/stats.html`**, an interactive treemap from rollup-plugin-visualizer. It shows every chunk and the modules inside it, with their raw, gzip and brotli sizes. The production build after these changes:

| File | Raw | Gzip | Loaded |
| --- | --- | --- | --- |
| `index-*.js` (main chunk) | 484 KB | 159 KB | first visit |
| `sql-wasm-browser-*.js` | 57 KB | 20 KB | when the database opens |
| `sql-wasm-browser-*.wasm` | 688 KB | 341 KB | when the database opens |
| `index-*.css` | 38 KB | 8 KB | first visit |
| `icons-*.woff2` | 7.7 KB | (already compressed) | first visit |
| 9 route chunks | 1.5–4.8 KB each | | when their route opens |

What the main chunk contains, by source size before minifying:

| Part | Share | Notes |
| --- | --- | --- |
| React DOM (with React and its scheduler) | ~40% | The renderer; every page needs it |
| React Router | ~26% | The data router; every page needs it |
| Pace's services, repositories and models | ~20% | The shared business logic, which the app needs at start to restore the session and route the user |
| `@noble/hashes` | ~5% | A pure-JavaScript PBKDF2 used by the phone app's tests. The web app uses the browser's own PBKDF2, but the shared `src/services/pbkdf2.ts` exports both from one file. Splitting that file would save about 15 KB gzipped |
| Pace's web views, state, UI and the rest | ~9% | |

Lighthouse's Performance score is already 100 with 0 ms blocking time, so no further splitting of the main chunk is needed.

## Keeping it there

- Rebuild the icons after changing the logo: `node web/scripts/make-icons.mjs`.
- See where bundle size goes: `npm run web:analyze`, then open `web/dist/stats.html`.
- Publish: `npm run web:deploy:pages`. Then re-run Lighthouse on the live site, as above.
