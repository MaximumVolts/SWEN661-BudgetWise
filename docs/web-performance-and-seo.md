# Web performance and SEO plan

**App:** Pace (BudgetWise), Expo SDK 57 / Expo Router, React Native 0.86, desktop build in Electron
**Date:** 24 November 2026
**Status:** planning. Pace is going to be published as a website. This document sets the performance budgets, image, code-splitting and lazy-loading strategy, SEO tags and sitemap for that site before it is built. The baselines in section 3 were measured on today's build; nothing else here is implemented yet.

## 1. What the website will be

Today, Pace's web build (`npx expo export --platform web`, in `dist/`) is only the renderer of the Electron desktop app. The plan is to publish it as a website, from the same Expo Router project, with two parts:

| Part | URLs | What it is | Indexed? |
| --- | --- | --- | --- |
| **Public site** (new) | `/`, `/features`, `/security`, `/accessibility`, `/download`, `/privacy` | Pages that explain Pace and bring people to it | **Yes**: this is what search and link previews are for |
| **Web app** (today's app, hosted) | `/app/sign-in`, `/app/create-account`, `/app`, `/app/transactions`, … | The budgeting app in the browser: sign-in, setup, then the signed-in sections | **No**: it shows one person's finances |

- **Everything app-related moves under `/app`.** Today the routes sit at the root (`/sign-in`, `/transactions`, `/settings`, …). Moving `src/views/routes/*` (other than the public pages) into `src/views/routes/app/` gives one prefix to exclude from search (section 8) and leaves the root free for the public site.
- **The Electron app stays** and keeps sharing the code. The `/download` page offers it. Its budgets are kept in section 4.3.
- **The site is served from a CDN** as static files: HTML, content-hashed JavaScript chunks, fonts and images, with Brotli compression and HTTP/2 or HTTP/3.

### 1.1 Decisions needed before building

These are outside performance and SEO, but they change the numbers in this plan.

| # | Decision | Options | Effect on this plan |
| --- | --- | --- | --- |
| D1 | **Where web users' data lives.** Today it's a SQLite file reached through the Electron bridge (`window.pace`), and the web build stops outside Electron with *"Pace for desktop must be run in its Electron shell"* | (a) **On the device, in the browser:** a browser implementation of the repositories, for example `expo-sqlite`'s web support (to be confirmed against the SDK 57 docs). It keeps the "your data stays on your computer" promise. (b) **On a server**, behind an API with accounts | (a) adds a WebAssembly database file to the app's download and may need cross-origin isolation headers, which must be tested with Plaid Link (section 5.2). (b) adds a network request to every page and needs a backend. Either way the change is in the repository layer only (MVCS), so services, controllers and views stay the same |
| D2 | **Plaid bank linking on the web.** The Plaid secret can't be in a browser | A small server endpoint for the token exchange, or no bank linking on the web at first | Plaid Link's script loads only on the bank-linking page (section 6) |
| D3 | **Domain** | Not chosen | The examples use `https://pace.example` as a placeholder |
| D4 | **Back behaviour on Tools pages** | Back returns to the previous page, or to the section the user came from | Needed for the memory fix in section 6 |

## 2. Rendering approach

- **Switch `web.output` from `"single"` to `"static"`** in `app.json`. Expo Router then writes one HTML file per route at build time.
  - **Public pages** arrive as finished HTML, with their text, title, description and Open Graph tags. Crawlers and link-preview services read them without running JavaScript, and the largest content paints before the JavaScript has loaded.
  - **App pages** are written as HTML shells (frame and sign-in form). Their data loads in the browser after sign-in, so nothing personal is ever in the HTML.
  - Dynamic routes (`bill/[id]`, `transaction/[id]`, …) hold private IDs. They are not pre-rendered (no `generateStaticParams`), and the host serves the `/app` shell for any `/app/*` URL.
- **Static rendering runs every route in Node at build time.** Code that touches `window`, `document` or `window.pace` when a module loads will break the build. It must move into effects or the repository layer (the desktop bridge is already behind repositories). This is the main code change the rendering switch needs.
- **The Electron app keeps working from the same export.** The `app://pace/` protocol handler serves files from `dist/`. It must be checked with per-route HTML and route chunks, including that a missing file shows an error screen, not a blank window.

## 3. Starting point: measured baselines

Measured on 24 November 2026 from the production web export (`dist/`, commit `1424f81` plus the working tree), on Windows 11 with scratch data. These are the figures the budgets in section 4 are set against.

**Bundle**

| | Size |
| --- | --- |
| JavaScript: one file, `entry-*.js` | **1,719 KB** raw · **457 KB** gzip · **360 KB** Brotli |
| Icon font (`MaterialIcons.ttf`, all 2,234 glyphs; the app references at most ~120) | **357 KB** |
| Other files: `index.html`, favicon, 19 small Expo Router PNGs | ~40 KB |
| Raster images in the UI | **none**: charts are SVG, icons come from the font |
| Requests for a cold load | 2 (HTML and JS), plus the font |

**What the JavaScript is made of** (minified bytes attributed through the source map):

| Part | KB | Share |
| --- | --- | --- |
| `expo-router` (includes its React Navigation) | 439 | 25.6% |
| `react-native-web` | 282 | 16.4% |
| `react-dom` | 179 | 10.4% |
| **App: `src/views/screens`** (phone and desktop screens) | **171** | **9.9%** |
| Runtime / unmapped (module system, polyfills) | 150 | 8.7% |
| App: `src/services` | 75 | 4.4% |
| App: `src/ui` | 55 | 3.2% |
| `react-native-svg` | 47 | 2.7% |
| App: `src/repositories` + `controllers` + `models` + `state` | 89 | 5.2% |
| `@noble/hashes` (PBKDF2 for passwords) | 22 | 1.3% |
| Everything else (around 60 small packages) | 210 | 12.3% |

Every page of the future site would load all of this today, including a public page that only shows text. The framework alone (Expo Router, React Native Web, React DOM and the runtime, about 1,050 KB raw) comes to an **estimated 220 KB Brotli**, at the bundle's overall compression ratio. That is the floor for any page built in this project.

**As a website** (the same build served with Brotli, Lighthouse's mobile throttling: 150 ms RTT, 1.6 Mbps, CPU 4× slower)

- Download and evaluation of the bundle (DOMContentLoaded) took **2.2 s**, measured.
- With the render time measured below, the sign-in page would be usable after an **estimated 2.9 s**. That is over the 2.5 s budget. It couldn't be measured end to end, because the build stops outside Electron (D1).

**In the desktop app** (cold load of `app://pace/`; median of 5 runs, or 3 for page changes). These show the render cost without the network.

| Metric | Normal CPU | CPU 4× slower (a low-end laptop or mid-range phone) |
| --- | --- | --- |
| HTML parsed and the bundle evaluated (DOMContentLoaded) | 85 ms | 356 ms |
| **Sign-in form on screen and usable** | **317 ms** | **1,060 ms** |
| Changing section (Ctrl+number until the new page title shows) | 39–71 ms | 401–758 ms; **Transactions 1,077 ms** |
| JS heap after garbage collection, freshly signed in | 16 MB | — |

**A memory problem found while measuring.** The five main sections (Home, Transactions, Spending, Budgets, Bills) live in a tab navigator. Each is mounted once and kept, which is fine.

The Tools and account pages (Monthly Comparison, Savings goals, Cash flow, Trends, Settings) are stack routes. `openSection` calls `router.navigate`, which **pushes another copy** of the page each time. Over three rounds through those five pages:
- mounted page titles went 6 → 12 → 18 → 24;
- DOM elements went 2,041 → 4,591;
- the heap after garbage collection went 16 → 26 MB.

Memory grows with every page change for as long as the tab or window is open. Browser tabs stay open for days, so this must be fixed before launch (section 6).

**Method:** a scratch Electron instance driven over the Chrome DevTools Protocol (CDP). Timings are taken inside the page (Navigation Timing, a 5 ms poll for the sign-in field, a MutationObserver for page titles), with a screencast running so the background window keeps painting. Throttling uses `Emulation.setCPUThrottlingRate` and `Network.emulateNetworkConditions`. The scripts are in the session scratchpad and are not part of the repo; section 9 proposes repo versions.

## 4. Performance budgets

A budget is a limit the site must not cross. **Ceilings** fail the build or block the release. **Targets** are what the work in sections 5–7 should reach before launch.

All web timings are for a **mid-range phone over slow 4G** (Lighthouse's mobile profile) at the 75th percentile, which is how Google's Core Web Vitals are judged. A desktop browser on broadband will be well inside them.

### 4.1 Load-time budgets

**Public pages** (`/`, `/features`, …)

| Metric | Ceiling | Target |
| --- | --- | --- |
| Largest Contentful Paint (LCP) | **2.5 s** | ≤ 1.8 s |
| Interaction to Next Paint (INP) | **200 ms** | ≤ 100 ms |
| Cumulative Layout Shift (CLS) | **0.1** | ≤ 0.05 |
| First Contentful Paint | 1.8 s | ≤ 1.2 s |
| Time to First Byte (from the CDN) | 0.8 s | ≤ 0.4 s |
| Lighthouse Performance / SEO / Accessibility / Best Practices | 90 / 95 / 100 / 95 | 95 / 100 / 100 / 100 |

**Web app** (`/app/...`)

| Metric | Today | Ceiling | Target |
| --- | --- | --- | --- |
| Sign-in page usable, first visit | about 2.9 s (estimate) | **2.5 s** | ≤ 2.0 s |
| Sign-in page usable, return visit (files cached) | not measured | 1.2 s | ≤ 0.8 s |
| Sign-in pressed to Home showing data | not measured | 1.5 s | ≤ 1.0 s |
| Section change to new page title | up to 1,077 ms (4× CPU) | **500 ms** | ≤ 200 ms |
| Response to a key or click (INP) | not measured | 200 ms | ≤ 100 ms |
| Layout shift (CLS) | not measured | 0.1 | ≤ 0.05 |
| JS heap after 100 section changes | grows (section 3) | **40 MB, and flat** | ≤ 30 MB |

### 4.2 Size budgets (checked on every production build)

Sizes are compressed with Brotli unless marked raw.

| Asset | Today | Ceiling (fail the build) | Target |
| --- | --- | --- | --- |
| **Public page: JavaScript** | 360 KB (the whole app) | **300 KB** | **≤ 230 KB** (close to the 220 KB framework floor) |
| Public page: HTML | — | 50 KB | ≤ 25 KB |
| Public page: total weight, first visit (HTML, JS, CSS, fonts, images) | — | **1,000 KB** | ≤ 600 KB |
| **App first load (sign-in): JavaScript** | 360 KB | **400 KB** | **≤ 250 KB** |
| App first load: JavaScript, raw (parse cost) | 1,719 KB | 1,850 KB | ≤ 1,200 KB |
| Any single route chunk | — | 60 KB | ≤ 30 KB |
| Fonts, total | 357 KB | 100 KB | **≤ 40 KB** (section 7) |
| LCP image (hero screenshot) | — | 150 KB | ≤ 100 KB |
| Any other image | — | 100 KB | ≤ 60 KB |
| Open Graph image | — | 300 KB | ≤ 150 KB |
| Local database WebAssembly (if D1 is option a) | — | set once measured | loads after the sign-in form, never before |
| Requests before the first paint | 3 | 6 | ≤ 4 |

The public-page JavaScript ceiling (300 KB) is high for pages that are mostly text, because every page in an Expo Router project carries the framework (section 3). With static HTML (section 2), the text and the LCP image don't wait for it, so LCP can still meet its budget. **If public pages miss their budgets once built, move them to a separate static site** with no framework JavaScript, keeping the same URLs, tags and sitemap. The trade-off is maintaining the design and accessibility work twice.

### 4.3 Desktop app budgets (Electron)

The desktop app loads from local disk, so only render time matters.

| Metric | Today (normal / 4×) | Budget (normal / 4×) |
| --- | --- | --- |
| Cold start to usable sign-in | 317 ms / 1,060 ms | ≤ 400 ms / ≤ 1,200 ms |
| Section change | ≤ 71 ms / ≤ 1,077 ms | ≤ 100 ms / ≤ 500 ms |
| JS heap after 100 section changes | grows | ≤ 40 MB, flat |

## 5. Code splitting

### 5.1 Where things stand

There is one 1.72 MB bundle (`web.output: "single"`, no async routes). Every page would load every screen, service and library: Monthly Comparison, statement PDF export, bank linking, onboarding, and both the phone and desktop layouts. On the website, that would include public visitors who never sign in.

### 5.2 Approach

1. **Route-level splitting with Expo Router async routes.** This is the largest saving for the least code.
   - In **SDK 57 it is opt-in** (SDK 58 turns it on for the web by default). Enable it in the `expo-router` plugin in `app.json`:
     ```json
     ["expo-router", { "root": "src/views/routes", "asyncRoutes": { "web": true, "default": "development" }, "sitemap": false }]
     ```
   - Each route file becomes its own chunk, loaded when the route is first visited and cached after that. The layouts leading to a URL stay in the first load.
   - Clear Metro's cache after the change (`npx expo export --platform web --clear`).
   - **Caveats from the Expo docs:** a custom `SuspenseFallback` export is ignored with async routes, and native production builds don't support them, which is why the option is limited to `web`. In development the HTML and JS can disagree, so judge performance on production builds only.
   - **Expected effect:** most of the 171 KB of `src/views/screens`, and the controllers and services used by only one screen, leave the first load. This is the bulk of the move from 1,719 KB to the 1,200 KB target.

2. **Split public pages from the app.**
   - The public pages get their own layout (`src/views/routes/(site)/_layout.tsx`) with a light header and footer. It must not import the app frame, the preference store, the dialog system or any service.
   - The app's root layout (`src/views/routes/app/_layout.tsx`) holds what is now in `src/views/routes/_layout.tsx`: auth guard, providers and frame.
   - Result: a public page loads the framework plus its own small chunk, and none of the app's code.

3. **Split the app by journey.** The route tree already separates three stages (`Stack.Protected`: signed out, setup, app).
   - The first load holds only the frame, the sign-in page and what it needs (auth service and PBKDF2).
   - Onboarding and bank linking load during sign-up.
   - The signed-in sections load after sign-in.
   - Async routes give this automatically, as long as shared code isn't imported eagerly from a layout. Review `_layout.tsx` and `AppFrameView` for imports that pull in signed-in screens.

4. **Load rarely used, heavy features on demand** (`await import()` at the point of use):
   - statement export (`statementEncoders`, PDF and CSV), only when the user saves a statement;
   - Monthly Comparison's export and Customize panel;
   - the date picker, only when a date field is opened;
   - Plaid Link's script and the bank-linking flow;
   - the local database's WebAssembly file (D1, option a): requested after the sign-in form is usable, so it downloads while the user types.

   These live in services and views, so the import goes where the controller calls the service, keeping MVCS. The service stays an interface, and the controller loads its implementation on demand.

5. **Shrink the shared code:**
   - **Tree shaking.** Confirm it's active for production builds (`EXPO_UNSTABLE_TREE_SHAKING=1`; check in Atlas). Mark the app `"sideEffects": false` in `package.json` where true, and keep imports as ES modules (CommonJS `require` isn't tree-shaken).
   - **`color`, `color-convert`, `color-name`** (19 KB) come in through a dependency. Find the importer in Atlas, and replace it if it's only for simple colour maths.
   - **Expo Router's debug `/_sitemap` screen** and its images ship in production. `"sitemap": false` (above) turns them off. The search-engine sitemap is a separate file (section 8.4).

6. **Keep both layouts.** The app also shows the phone layout when the window is narrow or zoomed (it's how it passes WCAG reflow), and on the website phones will use it directly. Async routes mean only the screen in use is loaded.

7. **Caching between visits.** Metro names chunks by content hash, so they can be cached for a year (`Cache-Control: public, max-age=31536000, immutable`). HTML is `no-cache`, so a new release is picked up straight away. A release then only re-downloads the chunks that changed. A service worker (offline use, install as an app) is a later option, not part of launch.

### 5.3 How to measure

- **Expo Atlas:**
  ```sh
  EXPO_ATLAS=true npx expo export --platform web
  npx expo-atlas .expo/atlas.jsonl
  ```
  Run it before and after each step, and record the first-load size of a public page and of `/app/sign-in` against section 4.2.
- **The bundle-size check** in section 9 enforces the ceilings in CI.

## 6. Lazy loading plan

| What | When it loads today | Plan | Why |
| --- | --- | --- | --- |
| **Route code** | All at start-up | Async routes (section 5.2): on first visit | First-load size |
| **App code on public pages** | All of it | None. Public pages have their own layout | Visitors who never sign in download only the framework |
| **App code from a public page** | — | When the pointer rests on, or keyboard focus reaches, "Sign in", prefetch the sign-in chunk (Expo Router `Link` `prefetch`, or a manual `import()`) | Sign-in opens without waiting. Skipped when the browser reports Save-Data |
| **Signed-in sections** | At start-up | After sign-in, **prefetch the five main sections' chunks while idle** (`requestIdleCallback`, after Home has rendered). Skipped on Save-Data or a 2G connection | The first visit to each section stays quick |
| **Heavy features** (statement export, Customize, date picker, Plaid, local database file) | At start-up | `import()` when first used, with a "Preparing…" state | Rarely used, or not needed before sign-in |
| **Tools pages** (Comparison, Goals, Cash flow, Trends, Settings) | **A new copy is mounted on every visit and never unmounted** (section 3) | `openSection` returns to the page if it's already in the stack, with Expo Router's `dismissTo`, or opens a sibling Tools page with `replace`. At most one copy of each page | Memory stays flat in tabs left open for days. **This changes what Back does** (D4) |
| **Long lists** (Transactions: every row is rendered; 1,077 ms at 4× CPU) | Every row at once | Render the rows in view plus a margin (windowing: `FlatList` with `initialNumToRender` / `windowSize`), or page in 50 rows at a time with "Show more" | The slowest section change. Must keep ARIA table semantics and keyboard order (`docs/accessibility-*`), so test with the accessibility suites |
| **Data** | Per page, when it opens (`useAsyncData`) | Keep. Add a short-lived cache for Home's summaries so returning to Home doesn't recompute | Already lazy |
| **Dialogs and panels** | Mounted only while open (`DialogContext`) | Keep | Already lazy |
| **Fonts** | The whole icon font before icons show | Subset or replace the icon font (section 7). Preload it in the HTML | 357 KB down to about 25 KB |
| **Images** (public pages) | — | Below the fold: `loading="lazy"`. The LCP image: `priority="high"`, never lazy | Section 7 |

## 7. Image optimization strategy

**Today** the app has no raster images in its interface:
- charts and progress bars are SVG, drawn from data, and hidden from assistive technology (the element around each carries the name);
- icons come from the Material Icons font;
- `assets/icon.png` (393 KB) is used only for native app icons and packaging;
- the favicon is 14.5 KB.

The public site adds real images: a hero screenshot on the landing page, feature screenshots, an image per page for link previews, and the icons browsers and phones use.

**1. Icons: the largest asset win.** The full Material Icons font is 357 KB, for at most about 120 of its 2,234 glyphs.
- **Preferred:** replace the font with **inline SVG components** for the icons used, generated once by a script and tree-shaken. That's about 0.5 KB each, roughly 30–50 KB in total, split across route chunks.
- **Alternative:** a **subset WOFF2** of the font with only the glyphs used. Regenerate it from the list of `IconName`s in the code, and fail the build if the code uses a glyph that isn't in the subset. Load it with `font-display: block`, so the ligature names never flash as text.
- Both keep the current behaviour: decorative icons hidden, meaningful icons labelled.

**2. Rules for every image on the site:**

| Rule | How |
| --- | --- |
| Formats | **AVIF**, falling back to **WebP**, then PNG / JPEG. **SVG** for the logo, diagrams and illustrations that are vectors. |
| Component | `expo-image` (`Image` from `expo-image`) rather than React Native's `Image`. On the web it supports WebP and AVIF, `loading="lazy" \| "eager"`, `priority="high" \| "normal" \| "low"`, `placeholder={{ blurhash }}`, `cachePolicy` and responsive sources (`responsivePolicy`, `webMaxViewportWidth`). |
| Responsive sizes | Each image in widths of 480, 960 and 1440 px (and 1920 for full-width heroes), chosen by the browser from `srcset` / `sizes`. Never ship an image larger than 2× its largest display size. |
| Layout shift | Always give width and height (or `aspectRatio`), so the space is reserved (CLS ≤ 0.1). |
| Loading | **LCP image** (the landing hero): `priority="high"`, never lazy, and preloaded in that page's `<head>`. **Below the fold:** `loading="lazy"`. **Placeholders:** a blurhash for screenshots; a plain tint for logos. |
| Compression | At build time: `sharp` (AVIF quality ~50, WebP ~75) from source PNGs kept in the repo. Size caps from section 4.2, checked in CI. |
| Caching | Content-hashed file names, served with `Cache-Control: public, max-age=31536000, immutable`. |
| Screenshots | Taken from the app with **sample data only**, never a real person's finances. Light and dark versions where the page follows the system theme (`<picture>` with `prefers-color-scheme`). |
| Accessibility | Every meaningful image has alt text (`expo-image`'s `alt` / `accessibilityLabel`) that says what the screenshot shows; decorative images are hidden. The accessible-name test (`a11yNames-test.tsx`) is extended to the public pages. |
| Bank logos (in the app) | Plaid's institution logos arrive as base64 PNG. Store each one once per institution with the user's data rather than fetching it each time, and give it a fixed 40 × 40 box. |

**3. Site icons:** `favicon.ico` (32 × 32), an SVG favicon, `apple-touch-icon.png` (180 × 180), and 192 and 512 px PNGs in a `manifest.webmanifest`. All are generated from the one source logo.

**4. Open Graph images:** 1200 × 630, PNG or JPEG (some link-preview services don't read WebP or AVIF), ≤ 150 KB. One per public page, with the logo and the page's one-line message at ≥ 4.5:1 contrast, described by `og:image:alt`. The app's pages share one generic image.

## 8. SEO: meta tags, Open Graph and sitemap

### 8.1 Rules

1. **Only the public pages are indexed.** The web app is excluded three ways:
   - every `/app` page has `<meta name="robots" content="noindex, nofollow">`;
   - the CDN adds the header `X-Robots-Tag: noindex` to everything under `/app/`;
   - `robots.txt` disallows `/app/`.

   This is a courtesy to search engines, not a security control. Privacy comes from the data never being in the HTML (section 2) and from access control on the data (D1).
2. **Public pages are static HTML** (section 2), so crawlers and link-preview services see each page's own title, description and Open Graph tags without running JavaScript. Today's `"single"` output would show every URL as the same page, titled "Pace".
3. **Every page, public or app, has a unique title** ("Transactions · Pace"). This also gives the browser tab, history and the Electron window a meaningful name (WCAG 2.4.2 Page Titled).
4. **One canonical address per page:** `https://`, no `www` (or the reverse, but only one), no trailing slash. The other forms redirect to it with a 301.

### 8.2 Where the tags go (SDK 57)

- **Site-wide defaults:** `src/views/routes/+html.tsx`, the root HTML file for static output. It sets `lang`, charset, viewport, `theme-color`, the default description, the icons, the manifest and the default Open Graph tags.
- **Per page:** `<Head>` from `expo-router/head` inside each route component. In SDK 57, `<Head>` contents are written into the static HTML.
- **SDK 58 change:** `<Head>` tags are no longer written into the static HTML; per-page metadata moves to `export function generateMetadata(): Metadata` (`import type { Metadata } from 'expo-router/server'`). Plan that migration with the SDK 58 upgrade.

Site-wide defaults (`+html.tsx`, outline):

```tsx
import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#FBFAF6" />
        <meta name="description" content="Pace keeps your budget, bills and spending in one place: private, fast and accessible." />
        <meta property="og:site_name" content="Pace" />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="en_US" />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="preload" href="/fonts/pace-icons.woff2" as="font" type="font/woff2" crossOrigin="" />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

A public page, for example `/accessibility`:

```tsx
import Head from 'expo-router/head';

<Head>
  <title>Accessibility · Pace</title>
  <meta name="description" content="Pace meets WCAG 2.2 AA: full keyboard use, screen reader names on every control, high contrast, colour-blind mode and reduced motion." />
  <link rel="canonical" href="https://pace.example/accessibility" />
  <meta property="og:title" content="Accessibility · Pace" />
  <meta property="og:description" content="Full keyboard use, high contrast, colour-blind mode and reduced motion." />
  <meta property="og:url" content="https://pace.example/accessibility" />
  <meta property="og:image" content="https://pace.example/og/accessibility.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Pace logo with the words: accessible budgeting" />
</Head>
```

Every app page, through a shared `PrivatePage` wrapper in `src/views` so no page can forget:

```tsx
<Head>
  <title>{`${pageTitle} · Pace`}</title>
  <meta name="robots" content="noindex, nofollow" />
</Head>
```

`https://pace.example` stands in for the real domain (D3).

### 8.3 Tag checklist (each public page)

| Tag | Rule |
| --- | --- |
| `<title>` | Unique; "Page · Pace"; ≤ 60 characters |
| `meta description` | Unique; 120–160 characters; says what the page offers |
| `link rel="canonical"` | Absolute URL, no query string; one per page |
| `og:title`, `og:description`, `og:url`, `og:type`, `og:site_name`, `og:locale` | Always present; `og:url` matches the canonical URL |
| `og:image` (+ `:width`, `:height`, `:alt`) | 1200 × 630, ≤ 150 KB, absolute URL |
| `twitter:card` | `summary_large_image`. Twitter / X falls back to the `og:` tags for title, description and image |
| `html lang` | `en` |
| Structured data | The landing page gets JSON-LD `Organization` and `WebSite`. The download page gets `SoftwareApplication` (name, operatingSystem "Windows, macOS, Web", applicationCategory "FinanceApplication", offers price 0) |
| Headings | One `<h1>`, then `<h2>`s in order (already true of the app's pages) |
| Links | Ordinary `<a href>` links between public pages (Expo Router `Link` renders these), so crawlers can follow them |
| `robots` | Public pages: indexable (no tag). App pages: `noindex, nofollow` |

### 8.4 Sitemap structure

Expo Router does **not** write a `sitemap.xml`. Its built-in `/_sitemap` is a debug screen listing routes, and is switched off for production (section 5.2). Instead, `sitemap.xml` and `robots.txt` go in the project's root **`public/`** folder (not `public/assets/`, which Metro reserves), and `npx expo export --platform web` copies them into `dist/`.

**Site map** (what each page is for and where it links):

```
/                       Landing: what Pace is, hero screenshot, "Sign in" and "Get started"
├── /features           What it does: budgets, bills, spending, goals, cash flow, statements
├── /security           How data is kept private (depends on D1)
├── /accessibility      Accessibility statement and conformance report (from docs/accessibility-*)
├── /download           Desktop app for Windows / macOS, and a link to the web app
├── /privacy            Privacy policy
└── /app/…              The web app: not in the sitemap, not indexed
```

The **sitemap lists only the public pages**:

| URL | Priority | Change frequency |
| --- | --- | --- |
| `/` | 1.0 | monthly |
| `/features` | 0.8 | monthly |
| `/download` | 0.9 | weekly |
| `/security` | 0.7 | monthly |
| `/accessibility` | 0.7 | monthly |
| `/privacy` | 0.3 | yearly |

`public/sitemap.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://pace.example/</loc><lastmod>2026-11-24</lastmod><changefreq>monthly</changefreq><priority>1.0</priority></url>
  <url><loc>https://pace.example/features</loc><lastmod>2026-11-24</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>
  <url><loc>https://pace.example/download</loc><lastmod>2026-11-24</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>https://pace.example/security</loc><lastmod>2026-11-24</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>
  <url><loc>https://pace.example/accessibility</loc><lastmod>2026-11-24</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>
  <url><loc>https://pace.example/privacy</loc><lastmod>2026-11-24</lastmod><changefreq>yearly</changefreq><priority>0.3</priority></url>
</urlset>
```

`public/robots.txt`:

```
User-agent: *
Disallow: /app/
Allow: /

Sitemap: https://pace.example/sitemap.xml
```

Putting the whole app under one `/app/` prefix (section 1) keeps this file short and safe: a new app route is excluded automatically, and the file doesn't publish the app's route list.

**Generating it:** a build script writes `sitemap.xml` from one list of public routes, with each `lastmod` taken from the git date of that page's file. The same list drives the per-page tag test (section 9), so the sitemap, the pages and the tests can't drift apart. Once the domain exists, submit the sitemap to Google Search Console and Bing Webmaster Tools.

## 9. Keeping to the budgets

| Check | When | Tool |
| --- | --- | --- |
| Bundle and asset sizes against section 4.2 | Every pull request, on a production build | Proposed `scripts/check-bundle-size.mjs`: Brotli-compresses what each public page and `/app/sign-in` load, and fails over a ceiling. Added to CI next to `npm run test:coverage` |
| What's in each chunk | Before and after each splitting step, and each release | Expo Atlas (`EXPO_ATLAS=true npx expo export --platform web`) |
| Core Web Vitals and Lighthouse scores (section 4.1) | Every pull request, on a preview deploy | Lighthouse CI (mobile), run on every public page and `/app/sign-in`, with the section 4.1 ceilings as assertions |
| Real-user Core Web Vitals | After launch, continuously | Search Console's Core Web Vitals report for public pages. For the app, the `web-vitals` library reporting LCP, INP and CLS **with the page's route pattern only** (`/app/bill/[id]`, never the real URL), and nothing about the user |
| App timings and memory (sections 4.1, 4.3) | Each release, and any change to routing or lists | A repo version of the CDP measurement in section 3 (`scripts/perf/app.mjs`): sign-in, section changes, the heap and mounted-page count after 100 section changes, at normal and 4× CPU |
| SEO tags and sitemap | Every pull request | Lighthouse SEO ≥ 95. A test that every public route has a title, description, canonical and `og:image`; every `/app` route has `noindex`; and `sitemap.xml` lists exactly the public routes |
| Accessibility | Every pull request | The existing suites (`a11yNames`, `a11yWidgets`, `keyboardDom`, contrast), extended to the public pages, plus axe on the preview deploy |

## 10. Roadmap

| Phase | Work | Effort | Budget it serves |
| --- | --- | --- | --- |
| **0. Decide** | D1 (data location), D2 (Plaid), D3 (domain), D4 (Back behaviour) | — | All |
| **1. Fix and measure** | Stop Tools pages piling up (`dismissTo` or `replace` in `openSection`) | Small | Heap |
| | Bundle-size check in CI with today's ceilings | Small | 4.2 |
| | Repo version of the measurement script | Small | 4.1, 4.3 |
| **2. Make it web-ready** | Move app routes under `/app`; separate public layout | Medium | 5.2 |
| | `web.output: "static"`; make every route safe to render at build time | Medium | 2, 8 |
| | Async routes for the web, `"sitemap": false`, idle prefetch after sign-in | Small–medium | 4.2 |
| | Browser data layer (D1) and Plaid endpoint (D2) | Large | 4.1 |
| **3. Slim down** | Icon font → inline SVG or subset WOFF2 | Medium | 4.2 |
| | Windowing or paging for the Transactions table | Medium | 4.1 |
| | `import()` for statement export, Customize, the date picker, Plaid and the database file | Small | 4.2 |
| **4. Public site** | The six public pages, screenshots, site icons and Open Graph images | Large | 4.1, 7 |
| | `+html.tsx`, per-page `<Head>`, `PrivatePage` with `noindex` | Small | 8 |
| | `sitemap.xml` generator and `robots.txt`; CDN caching and `X-Robots-Tag` headers | Small | 8 |
| **5. Launch** | Lighthouse CI passing on all budgets; Search Console and Bing set up; real-user monitoring on | Small | 9 |
| **Later** | SDK 58 upgrade: move per-page metadata to `generateMetadata`. Optional service worker for offline use | Small | 8 |
