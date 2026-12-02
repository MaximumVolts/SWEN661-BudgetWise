# Pace for the web

Pace runs as a web app (an installable PWA that works offline) as well as on phones and in the Electron desktop app. The web app lives in `web/`. It's a **standalone web app**: static files any browser opens from any web host, with no Electron and no server code. It **shares the Expo app's models, services, repositories and controllers** (`src/`), so every feature and business rule is the same code on every platform. It brings its own views (DOM and CSS), navigation (React Router) and browser data storage.

```sh
npm run web                # dev server: http://localhost:5173
npm run web:build          # typecheck, then production build in web/dist/
npm run web:preview        # serve the production build: http://localhost:4173 (service worker on)
npm run web:build:pages    # the production build for GitHub Pages (see below)
npm run web:preview:pages  # serve it: http://localhost:4173/SWEN661-BudgetWise/
```

The service worker only runs in the production build, so test offline and install with `web:build` and then `web:preview`.

## Deploying to GitHub Pages

The site isn't deployed yet. `npm run web:build:pages` builds it for GitHub Pages, and `web/.env.pages` holds that build's settings:

- **Served under the repository's name.** GitHub serves a project site at `https://<owner>.github.io/SWEN661-BudgetWise/`, so the build sets `PACE_BASE=/SWEN661-BudgetWise/`. Every URL the app uses is under that path: its files, routes, service worker, manifest and notification icons. If the repository is renamed, change `PACE_BASE` to match.
- **Links to any page work.** GitHub Pages only serves files, so a link such as `/SWEN661-BudgetWise/bills` would get GitHub's "not found" page. The build adds a `404.html` that is the app itself, so it opens on the right page. Once the service worker is installed, it serves those links from its cache as normal pages. The first visit straight to a deep link still arrives with HTTP status 404 (Chrome notes it in the console). That's how GitHub Pages serves single-page apps; opening the site's root has no 404.
- **`.nojekyll`** is added so GitHub serves every built file as-is.
- **Bank linking is off.** Plaid doesn't accept requests from web pages (no CORS), and GitHub Pages can't forward them, so `VITE_PLAID_PROXY` is empty. Connecting a bank then says it isn't available on this copy of Pace, and everything else works. To turn it on, deploy a small forwarding service (for example a Cloudflare Worker that sends `POST <proxy>/<path>` to `https://sandbox.plaid.com/<path>` and allows your Pages origin), and put its URL in `VITE_PLAID_PROXY`. The build adds that origin to the Content Security Policy. Each user enters their own Plaid sandbox keys in Profile, so no secret goes into the build.

To publish it later, either:

- **GitHub Actions** (recommended): in the repository's *Settings → Pages*, choose *GitHub Actions*, then add a workflow that runs `npm ci` and `npm run web:build:pages`, and deploys `web/dist` with `actions/upload-pages-artifact` and `actions/deploy-pages`; or
- **A branch**: push the contents of `web/dist` to a `gh-pages` branch and choose it in *Settings → Pages*.

Data stays in each visitor's own browser (IndexedDB) and is never uploaded. All of a user's sites on `<owner>.github.io` share one origin, so the service worker only handles requests under Pace's own path.

## Requirements and where they're met

| Requirement | Where / how |
| --- | --- |
| All features from mobile/desktop | Every screen of the phone and desktop apps has a page: sign in, create account, password reset, onboarding, connect bank, Home, Accounts, Add account, Transactions and detail, Spending and category, Budgets, budget detail, budget form, budget categories, Bills (upcoming / recurring), bill detail, bill form, Monthly Comparison (with Customize, CSV and PDF), Savings goals and new goal, Cash flow and expected income, Trends, Notifications, Settings, Profile, Statements, plus the keyboard shortcuts list and the search box. Each page is driven by the **same controller hook** the phone app uses (`src/controllers/*`). |
| React Router | `react-router` v7 data router (`web/src/views/router.tsx`). Routes are grouped by journey stage (signed out / setup / app) behind `StageGuard`, like the phone app's `Stack.Protected`. Pages are lazy-loaded per feature (code splitting). `web/src/navigation/appNavigator.ts` implements the app's `AppNavigator` interface on React Router, so controllers navigate exactly as they do on the phone. |
| State management | **Context API**: services (dependency injection), session, display preferences, notices, dialogs and page shortcuts (`src/state/` and `web/src/state/`). **Zustand** (`web/src/state/uiStore.ts`) holds the browser and UI state: the phone layout's drawer, online/offline, "update available", "ready offline" and the install offer. |
| Responsive CSS | Mobile-first CSS with custom properties (`web/src/styles/`). Breakpoints: < 768 px phone, 768–1023 px tablet, ≥ 1024 px desktop (and 1280 px for a third dashboard column). Grids reflow, tables become labelled cards on phones, and dialogs become bottom sheets on phones. |
| Form handling and validation | `web/src/ui/fields.tsx`: `Form`, `TextField`, `MoneyField`, `DateField`, `SelectField`, `Switch`, `Checkbox`. The **services** validate (they throw `FieldValidationException` with per-field messages, the same rules on every platform). The form shows each message under its field, marks it `aria-invalid` and links it with `aria-describedby`, lists the count at the top, and **moves focus to the first invalid field**. Submit runs once at a time (the button shows it's busy), and Enter submits. Phones get the right keyboard (`inputMode="decimal"` for money, a date picker for dates) and `autocomplete` hints. |
| PWA (manifest, service worker) | `web/public/manifest.webmanifest`: name, icons (192, 512, maskable), standalone display, theme color, shortcuts. `web/sw/service-worker.js`: the build fills in a list of **every file** of that build (`serviceWorker()` plugin in `web/vite.config.ts`), so the whole app is cached on the first visit. A new version waits and the app offers **Update now**. Chromium's install offer appears as **Install app** (sidebar, the phone's More drawer, Settings). |
| Offline functionality | All data is on the device: **SQLite (WebAssembly, sql.js) saved in IndexedDB** (`web/src/platform/browserDatabase.ts`), with the same schema and repositories as the phone. Budgets, bills, goals, expected income, notes, categories, settings and sign-in work with no connection. Plaid answers that only read data are kept (`web/src/platform/plaidFetch.ts`), so balances and transactions show as of the last sync. An offline bar says what still works. |

## Architecture

```
src/ (shared, unchanged)                 web/src/ (browser only)
  models/        plain data                views/pages/    pages: render a controller's data
  services/      business rules            views/layout/   app shell, journey frame, search
  repositories/  data access (SQL, Plaid)  views/router.tsx  React Router routes and guards
  controllers/   one hook per screen       ui/             reusable components (fields, list rows, charts, modal…)
  state/         Services + Session ctx    hooks/          custom hooks (media queries, element width, shortcuts, PWA)
                                           state/          browser versions of Notice/Dialog/Preferences/Shortcuts + Zustand store
                                           navigation/     AppNavigator on React Router
                                           platform/       browser repositories (SQLite/IndexedDB, vault, notifications, statements, Plaid)
                                           services/browserServices.ts   composition root
```

- **MVCS and repositories, as in CLAUDE.md.** Pages only render. Each page module's `…Route` reads URL params and calls the controller hook. Controllers coordinate. All business logic stays in `src/services`, and the browser repositories in `web/src/platform` only persist and retrieve. ESLint enforces the layers for `web/` too (see the end of `eslint.config.js`).
- **How the web app gets browser versions without changing `src/`.** A small Vite resolver plugin (`browserImplementations()` in `web/vite.config.ts`) swaps a few shared modules for browser ones with the same exports: `navigation/appNavigator`, `state/DialogContext`, `state/NoticeContext`, `state/PreferencesContext`, `state/ShortcutsContext` and `services/deviceServices`. Each browser module is typed `typeof Shared.x`, so TypeScript fails if it drifts from the shared interface. The plugin also **fails the build** if any `react-native` or `expo-*` code would end up in the bundle.
- **Expo Router stays for the Expo app.** The phone and desktop builds still use Expo Router, as `AGENTS.md` requires. The web app is a separate Vite entry that uses React Router, as the assignment asks.

## Browser data and security

| Phone / desktop | Web (`web/src/platform/`) |
| --- | --- |
| expo-sqlite / node:sqlite | sql.js (SQLite in WebAssembly), saved to IndexedDB 250 ms after each change and whenever the page is hidden |
| Keychain / Keystore / safeStorage | AES-GCM with a **non-extractable** WebCrypto key kept in IndexedDB (`browserVault.ts`) |
| expo-notifications / Electron | Notifications API through the service worker; reminders fire while Pace is open in a tab or as an installed app, and are rescheduled each time it starts |
| Share sheet / Save dialog | CSV downloads; PDF opens the print dialog ("Save as PDF") |
| PBKDF2 (native / WebCrypto) | PBKDF2 in WebCrypto |

- **One tab at a time.** The database is held in the tab's memory, so a Web Lock (`pace-app`) keeps a second tab from overwriting the first. The second tab says Pace is open elsewhere.
- **Content Security Policy** in the production page: only this site's own scripts, styles, fonts and connections, plus `'wasm-unsafe-eval'` for SQLite.
- **Sessions aren't kept across reloads**, as on the phone and desktop: reloading returns to sign in, and the data stays.
- **Plaid needs a forwarding service.** Plaid doesn't accept requests from web pages (no CORS). By default the app sends them to `/plaid/…` on its own site, and the dev and preview servers forward them to `https://sandbox.plaid.com` (`plaidForwarding` in `web/vite.config.ts`). `VITE_PLAID_PROXY` points them somewhere else, or turns bank linking off when it's empty (the GitHub Pages build). Everything except bank linking and syncing works without it.

## Responsive behavior

| | Phone (< 768 px) | Tablet (768–1023 px) | Desktop (≥ 1024 px) |
| --- | --- | --- | --- |
| Navigation | Top bar (logo, search, notifications, profile) and a **bottom tab bar**: Home, Activity, Spending, Budgets, Bills, **More** (a sheet with Tools, Notifications, Settings, Install) | **Navigation rail**: icons with short labels, grouped like the sidebar | **Full sidebar** (Overview, Tools, Notifications, Settings, who's signed in) and a top bar with the breadcrumb and the **search box** (Ctrl/⌘ + K) |
| Layout | One column; tables become labelled cards; choices open as bottom sheets | Two-column dashboard and grids; dialogs centered | Two- and three-column pages; side panels (Customize) |
| Targets | **Touch (`pointer: coarse`): 48 px** controls; switches get a 48 px hit area | Same as the pointer in use | **Mouse (`pointer: fine`): 36 px** controls, denser lists |

Target size follows the **pointer**, not the width: a touchscreen laptop gets touch-sized controls, and a narrow desktop window gets mouse-sized ones. Both are above WCAG 2.5.8's 24 px. Charts measure their container (`useElementWidth`) and draw at real size, so their text never scales down on phones.

## Accessibility, kept from the other apps

Skip link; one `h1` per page, which is also the tab title; focus moves to the page after navigation; visible 3 px focus rings; native `<dialog>` modals (focus kept inside, Esc closes, focus returns); an ARIA combobox for search; radio-group segmented controls (arrow keys); `role="switch"` toggles; live-region notices that pause on hover/focus; high contrast and colorblind palettes (CSS variables); "Turn off animations" and `prefers-reduced-motion`; the same keyboard shortcuts as desktop (Ctrl/⌘ + 1–9, K, S, N, P, ?).

## How it was tested

**Automated tests**, in the repository (details in the README's [Tests and coverage](../README.md#tests-and-coverage)):

- **Jest + React Testing Library** (`web/__tests__/`, 121 tests). These cover:
  - every page and its interactions, on the real app and services;
  - the reusable components and custom hooks;
  - the browser repositories: IndexedDB, SQLite, vault, notifications, statements and Plaid;
  - the service worker hook, the navigator and the one-tab lock.

  `npm test -- --coverage` checks `src/` and `web/src/` together against a 75% minimum; `web/src` is at 97% statements and 90% branches.
- **Playwright** (`web/e2e/`): five critical flows in Chromium, Firefox and WebKit, against the production build. They are:
  - getting started;
  - a recurring bill kept across visits;
  - a budget and a savings goal;
  - the responsive layouts and target sizes;
  - offline use.

  Run them with `npm run test:e2e`.

The tests found and fixed three bugs:
- "Update now" didn't apply the new version.
- After one failed save, the database stopped saving.
- After signing out and back in, the app returned to the page you'd signed out from.

**Before that**, a test script drove Google Chrome (158, headless) over the Chrome DevTools Protocol against two builds:

- the **GitHub Pages build**, served by a stand-in for GitHub Pages: files only, under `/SWEN661-BudgetWise/`, `404.html` with status 404 for anything else, and no forwarding;
- the **default build** (`web:preview`), at the site's root with Plaid forwarding.

The checks:

- **GitHub Pages.** The first visit is straight to a deep link (`/SWEN661-BudgetWise/bills?view=recurring`), which `404.html` answers: the app opens and sends you to sign in. After install, a deep link loads from the service worker with status 200. Connecting a bank with linking off shows the "isn't available on this copy" message.
- **The full journey.** Sign-in with wrong credentials (field marked invalid). Create account with an empty submit (seven field errors, focus on the first), then valid. Onboarding, then connect bank → Not now.
- **Features.**
  - Bills: add a bill (errors first, then valid), the bill's action menu, and the bill listed under Recurring.
  - Goals: create a goal, then add money in a prompt dialog (the total updates).
  - Cash flow: add expected income.
  - Settings: high contrast restyles the page.
  - Keyboard and search: Ctrl+2 opens Transactions, ? opens the shortcuts list, and the search box's results open their page.
- **Every route at 375, 768 and 1440 px** (375 px with touch emulation, so `pointer: coarse`): 22 routes × 3 widths. On each page it checked for an `h1`, **no horizontal overflow**, and **no interactive element under 44 px (touch) or 24 px (mouse)**.
- **PWA and offline.** The service worker is active and the manifest valid, with all 29 build files cached. Then, **with the network off**: reload, sign in (from IndexedDB), and the saved bill and goal are there, with the offline bar showing.
- **Console.** No errors or warnings in either build (React's development warnings were checked on the dev server too). The one exception is the GitHub Pages first-visit deep link, where Chrome logs the 404 status, as explained above.
- Also run: `npm run typecheck`, `npm run lint` (0 warnings), and the existing 517 Jest tests (all pass).
