# Pace

SWEN 661 Team 2 project. Pace is a budgeting app for young professionals, delivered as an **Electron desktop app** (Windows, macOS, Linux). The same codebase also builds for Android and iOS.

**Team BudgetPros:** Max Stine (MaximumVolts) · Logan Humphries-Russ (g3arshift) · Carolyn Sangi (carolyn-tech) · [Team Charter](https://docs.google.com/document/d/1n2uISLKm6WkJXohyP-CczqJu6Tqhhx5R2Y6sqGSlnKE/edit?usp=sharing)

| | |
| --- | --- |
| Domain | Finance |
| User group | Young professionals |
| Technical | External API integration (Plaid) |
| Accessibility | Works without color perception |
| Features | Expense tracking, budget categories, spending trends, bank API (Plaid), bill reminders, colorblind-friendly charts |

Pace is built with Expo SDK 57, TypeScript and Expo Router (which runs on React Navigation). Its Expo web export is what the Electron desktop app (`desktop/`) runs. Separately, `web/` is a standalone web app for any browser (Vite + React Router, an installable PWA) that shares the same services and controllers. It uses the React Context API for shared state, and Jest (React Native Testing Library for the app, React Testing Library for the web app) and Playwright for tests. Earlier prototypes (Flutter, Figma Make/Vite) were removed from the repository and are still in its git history.

Pace only ever talks to **Plaid's sandbox** (`sandbox.plaid.com`). It can't link a real bank, and there is nowhere to enter real bank details.

## Quick start (desktop)

```sh
npm install
npm run desktop        # build the web bundle and open Pace in Electron
```

`npm run desktop:dist` builds an installer in `build/desktop-release/`. See [Desktop with Electron](#desktop-windows-macos-linux-with-electron) for details.

**In a browser:** `npm run web` starts the web app (an installable PWA that works offline) at http://localhost:5173. It's a standalone web app, ready for GitHub Pages. See [docs/web-app.md](docs/web-app.md).

**Contents:** [Assignment 5 checklist](#assignment-5-checklist) · [First-time setup](#first-time-setup) · [Commands](#commands) · [Building and deploying](#building-and-deploying) · [Tests and coverage](#tests-and-coverage) · [Security analysis](#security-analysis) · [Compared with the Flutter version](#compared-with-the-flutter-version) · [How it's organised](#how-its-organised) · [Troubleshooting](#troubleshooting)

## Assignment checklist

| Requirement | Where / how |
| --- | --- |
| Feature parity with Flutter | Every Flutter screen has a React Native counterpart (28 screens), see [Compared with the Flutter version](#compared-with-the-flutter-version). The one gap is Google sign-in. |
| React Navigation | Expo Router's `Stack` and `Tabs` are React Navigation navigators (`src/views/routes/_layout.tsx`, `(tabs)/_layout.tsx`). Sign-in guards use `Stack.Protected`. |
| State management | React Context: `ServicesContext`, `SessionContext`, `PreferencesContext`, `NoticeContext`, `DialogContext` (`src/state/`) |
| Phone and tablet layouts | `src/ui/responsive.ts` (`useResponsive`): from 768 dp wide, screens are centered at a readable width and the dashboard switches to two columns. The app rotates freely, and `ios.supportsTablet` is on. |
| Accessibility | Every touch target has an `accessibilityRole` plus a label (its text or `accessibilityLabel`). Other props: `accessibilityState` (selected/checked/disabled), headings marked `header`, charts read out as text, decorative icons hidden, 48×48 minimum targets, high contrast and colorblind modes, and **Settings → Turn off animations** (dialogs and screens appear without fading or sliding; also off whenever the system asks for reduced motion). |
| Built with Expo | Expo SDK 57, EAS Build profiles in `eas.json` |
| File structure | screens `src/views/screens`, components `src/ui`, hooks `src/controllers` (one `useXController` hook per screen) and `src/ui/responsive.ts`, utils `src/utils` |
| ESLint, no errors | `npm run lint` (Expo config, MVCS import rules, `eslint-plugin-security`) |
| Type checking | TypeScript strict, `npm run typecheck` |
| Security analysis | `npm run security`, see [Security analysis](#security-analysis) and [SECURITY.md](SECURITY.md) |
| Android / iOS builds | `npm run build:android` / `npm run build:ios` (EAS), or a local APK with `npm run build:android:local` |
| Jest + RNTL tests, 60%+ coverage | 517 tests in `__tests__/`, at about 90% statement and 81% branch coverage (75% is enforced). `npm run test:coverage` writes the HTML report to `coverage/lcov-report/index.html`; the summary is in [docs/test-coverage-report.md](docs/test-coverage-report.md). |
| Web accessibility (axe, WAVE, Lighthouse, keyboard, screen reader) and cross-browser testing | axe: 0 violations on 67 pages and states in Chrome, Firefox and Safari (WebKit); Lighthouse Accessibility 100; keyboard-only, focus-management and semantic-HTML tests in all three browsers; the NVDA video script; browser-specific issues and fixes. See [docs/accessibility-testing.md](docs/accessibility-testing.md). `npm run test:a11y` |
| Lighthouse 90+ and web performance (WebP icons, route code splitting, lazy loading, bundle analysis) | 100 in Performance, Accessibility, Best Practices and SEO, on mobile and desktop, for the live site. Scores, screenshots, before / after and the bundle analysis: [docs/lighthouse-report.md](docs/lighthouse-report.md). `npm run web:analyze` writes the bundle treemap to `web/dist/stats.html`. |
| Web app testing: Jest, React Testing Library, Playwright, 75%+ coverage | 121 Jest + React Testing Library tests for `web/` (`web/__tests__/`: components, hooks, browser repositories, every page and user interaction) and 5 critical flows in Playwright on Chrome, Firefox and Safari (WebKit) (`web/e2e/`). With the app's tests: 638 tests at 91.9% statements, 83.6% branches, 90.8% functions, 93.9% lines. `npm test -- --coverage` writes `coverage/lcov-report/`. See [Tests and coverage](#tests-and-coverage). |
| Framework comparison | [`docs/framework-comparison.md`](docs/framework-comparison.md) (export it to PDF/Word to submit) |
| Web performance and SEO strategy | [`docs/web-performance-and-seo.md`](docs/web-performance-and-seo.md): plan for publishing Pace as a website, covering performance budgets against measured baselines, image optimization, code splitting, lazy loading, meta tags / Open Graph, sitemap |
| Web app (React Router, PWA, offline) | `web/`: the same features, services and controllers in the browser. React Router, Context API + Zustand, responsive CSS (375 / 768 / 1440 px tested), validated forms, a manifest and service worker, and offline storage (SQLite in IndexedDB). See [docs/web-app.md](docs/web-app.md). `npm run web` |

## First-time setup

1. Install Node.js 22.13 or newer (the desktop app's main process uses `node:sqlite`, which Electron provides). For the mobile builds you also need Android Studio with an emulator, or an Android phone with USB debugging.
2. Clone the repository:
   ```sh
   git clone https://github.com/MaximumVolts/SWEN661-BudgetWise.git
   cd SWEN661-BudgetWise
   ```
3. Run `npm install`.
4. Get free Plaid **sandbox** keys at https://dashboard.plaid.com → Developers → Keys. You need the client ID and the **Sandbox** secret, never the Production one. Each user enters their own keys when creating a Pace account (you can change them later on Profile). Keys are stored only on the device, never in the code or the app build.
5. Start the desktop app with `npm run desktop` (or `npm run desktop:dev` for fast refresh while developing). For Android, use `npm run android`, which makes a development build that later runs reuse with `npm start`. Expo Go can't run Pace, because Pace uses native modules that Expo Go doesn't include (see [Troubleshooting](#troubleshooting)).
6. In the app:
   1. Create an account. Choose a username, password and security question, and enter your Plaid sandbox keys.
   2. Pick your priorities.
   3. Tap **Connect test bank with Plaid**. This links First Platypus Bank using Plaid's published test user (`user_good` / `pass_good`).

   Right after linking, Plaid takes a few seconds to prepare transactions. The screens fill in on their own.

## Commands

| Command | What it does |
| --- | --- |
| `npm run web` | Web app (Vite + React Router) dev server at http://localhost:5173, see [docs/web-app.md](docs/web-app.md) |
| `npm run web:build` / `npm run web:preview` | Production web build in `web/dist/` (PWA, offline) / serve it at http://localhost:4173 |
| `npm run web:analyze` | Production build plus a bundle size treemap in `web/dist/stats.html` (see [docs/lighthouse-report.md](docs/lighthouse-report.md)) |
| `npm run web:build:pages` / `npm run web:preview:pages` | The same, built for GitHub Pages (served under `/SWEN661-BudgetWise/`, bank linking off) / serve it at http://localhost:4173/SWEN661-BudgetWise/ |
| `npm run web:deploy:pages` | Build for GitHub Pages and publish to the `gh-pages` branch: https://maximumvolts.github.io/SWEN661-BudgetWise/ |
| `npm run plaid-proxy:deploy` | Deploy the Plaid forwarder (Cloudflare Worker) that lets the GitHub Pages site link banks; see [web/plaid-proxy/README.md](web/plaid-proxy/README.md) |
| `npm run desktop` | Export the web build and run it in the Electron desktop app |
| `npm run desktop:dev` | Metro dev server + Electron, with fast refresh |
| `npm run desktop:pack` | Unpacked desktop app in `build/desktop-release/` (for a quick check) |
| `npm run desktop:dist` | Desktop installer for this OS (Windows `.exe`, macOS `.dmg`, Linux `.AppImage`) |
| `npm start` | Start the Metro dev server (for an installed development build) |
| `npm run android` / `npm run ios` | Build and run a development build on an emulator/simulator or device |
| `npm test` | All Jest tests: the Expo app's (React Native Testing Library) and the web app's (React Testing Library) |
| `npm test -- --coverage` / `npm run test:coverage` | The same, with a coverage report in `coverage/` (HTML at `coverage/lcov-report/index.html`); fails below 75% |
| `npm run test:web` | Only the web app's Jest tests |
| `npm run test:a11y` | Accessibility tests (axe on every page and state, keyboard and focus, semantic HTML) in Chrome, Firefox and WebKit, then the report in `docs/accessibility/axe-report.html` |
| `npm run test:e2e:install` | Once: download the browsers Playwright drives (Chromium, Firefox, WebKit) |
| `npm run test:e2e` | End-to-end tests: builds the web app, serves it, and runs the critical flows in Chrome, Firefox and Safari (WebKit); report: `npx playwright show-report` |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint (Expo config, layer rules, security rules) |
| `npm run audit` | `npm audit` of the packages that ship in the app |
| `npm run security` | lint + audit |
| `npm run build:android` | Cloud release build on EAS, giving an installable `.apk` |
| `npm run build:ios` | Cloud iOS build on EAS (Simulator build, so no Apple developer account is needed) |
| `npm run build:android:local` | Release `.apk` built on this machine (needs Android Studio) |

## Building and deploying

### Android, on your machine (no Expo account)

```sh
npm run build:android:local
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`. Install it by copying it to the phone and opening it (allowing installs from that source), or over USB with `adb install android/app/build/outputs/apk/release/app-release.apk`.

### Android and iOS, in the cloud with EAS Build

You need a free Expo account (`npx eas-cli@latest login`). The first build asks to create the EAS project and links it in `app.json`.

| Profile (`eas.json`) | Android | iOS |
| --- | --- | --- |
| `preview` (default for the npm scripts) | Release `.apk` for direct install | Release build for the iOS Simulator (no Apple account) |
| `preview-device` | Same as `preview` | Ad hoc `.ipa` for registered devices (needs an Apple Developer account) |
| `production` | `.aab` for Google Play, with an auto-incremented version code | App Store build |

```sh
npm run build:android          # or: npx eas-cli@latest build -p android --profile preview
npm run build:ios              # Simulator build
npx eas-cli@latest build -p ios --profile preview-device   # a real iPhone
```

When a build finishes, EAS prints a download link and QR code. To run the iOS Simulator build, unpack the `.tar.gz` and drag `Pace.app` onto a running simulator.

Native `android/` and `ios/` folders are generated (Continuous Native Generation) and git-ignored. Native settings belong in `app.json`. APKs, AABs and IPAs are git-ignored and contain no Plaid keys.

### Desktop (Windows, macOS, Linux) with Electron

The desktop app is the same Expo app and codebase. Its web build (`expo export -p web`, a single-page app in `dist/`) runs inside Electron.

**Desktop layout.** At 1024px wide and up, the app follows the desktop design:

- **Signed-in pages** sit in a frame: a sidebar with the sections, the tools, notifications (with an unread count), settings and who is signed in, plus a top bar with the breadcrumb, a transaction search box and the bell.
- **Signing in and setup** sit beside a brand panel with the three-step stepper (Your account → Your priorities → Connect your bank).
- **Page layouts** use tables, multi-column grids and a title row with actions. Each page's desktop layout is in `src/views/screens/desktop/`, and its `…Screen` component picks it when `useDesktop()` is true. The shared pieces (panels, tables, chips, drawer) are in `src/ui/desktop.tsx`.
- **Narrower windows** get the phone/tablet layout, and resizing keeps you on the same page.

Desktop also adds **Monthly Comparison** (Tools): spending by category in two months, with $ and % change, expandable merchant rows, CSV or printable-PDF export, and a Customize panel for categories, columns, number format, header, density, change indicators and the highlight threshold. Your choices are saved per user (they apply to the PDF and CSV too), and Reset puts the defaults back. Changes always show a sign and an "Up"/"Down" label, so they read without color.

```sh
npm run desktop       # build and run
npm run desktop:dev   # develop with fast refresh (Metro on :8081)
npm run desktop:dist  # installer in build/desktop-release/ (unsigned)
```

The renderer is sandboxed, with no Node access, context isolation and a strict content security policy. A browser page can't do everything the phone app does, so `desktop/main.js` (Electron's main process) does those jobs. The renderer reaches it only through the small bridge in `desktop/preload.js`:

| Phone (`deviceServices.ts`) | Desktop (`deviceServices.web.ts` → `desktop/main.js`) |
| --- | --- |
| expo-sqlite | `node:sqlite`: `pace.db` in the app's user-data folder |
| expo-secure-store | Electron `safeStorage` (Windows DPAPI / macOS Keychain / libsecret), `secrets.json` |
| expo-notifications | System notifications. Scheduled reminders fire while Pace is open or minimised, and are rescheduled at launch |
| expo-print + share sheet | A Save dialog. PDFs are printed from the statement HTML |
| react-native-quick-crypto PBKDF2 | WebCrypto PBKDF2 (same hashes, so accounts work on both) |
| `fetch` to Plaid | Sent from the main process (Plaid blocks browser requests). Only `https://sandbox.plaid.com/` is allowed |
| System date picker | The browser's date input (`src/ui/DatePicker.web.tsx`) |

**Keyboard.** Everything works from the keyboard. Press `?`, Ctrl + / or F1 (or use the keyboard button in the top bar, or **Help → Keyboard Shortcuts**) for the full list. `?` is the only single-key shortcut, and **Settings → Single-key shortcuts** turns it off. Ctrl is ⌘ on a Mac, where Ctrl also works.

| Keys | What they do |
| --- | --- |
| Ctrl + K | Search: type to search transactions, or pick a page. ↑ ↓ choose, Enter opens, Esc clears |
| Ctrl + 1 … 9, Ctrl + , | Home, Transactions, Spending, Budgets, Bills, Monthly Comparison, Savings goals, Cash flow, Trends; Settings |
| Alt + ← / → (⌘ + [ / ] on a Mac), mouse Back / Forward | Back / Forward |
| Ctrl + S | Save the form on screen (budget, bill, goal, expected income, profile) |
| Ctrl + N | Add a budget, bill or goal, on Budgets, Bills or Savings goals |
| Ctrl + P | Print Monthly Comparison (save as PDF) |
| Tab, then Enter | "Skip to main content", the first Tab stop |
| ← → ↑ ↓ | Move between tabs, options and choices in a picker (one Tab stop per group) |
| Space | Tick checkboxes and switches |
| Tab to a message, then Enter | Close the message at the top of the screen (**Settings → Keep messages on screen** keeps them until closed) |
| Esc | Close a dialog, the Customize panel or search; focus goes back where it was |
| Date fields: Enter, then type or ↑ ↓ | Edit the date (Enter sets it, Esc cancels). Clicked open, the calendar pop-up opens instead |

The Ctrl shortcuts also work while typing in a field (Ctrl + S saves the form you're typing in). Back and Forward also work on the sign-in and sign-up pages. The keyboard-only test results are in [docs/keyboard-testing-checklist.md](docs/keyboard-testing-checklist.md). The full accessibility conformance report (VPAT® 2.5 INT: WCAG 2.2 A–AAA, Section 508, EN 301 549) is [docs/accessibility-conformance-report.md](docs/accessibility-conformance-report.md).

Dialogs and panels keep focus inside while open, and shortcuts don't reach the page behind them. After a shortcut opens a page, focus moves to that page. The sidebar has three labelled navigation landmarks (Primary, Tools, Account), next to the top bar (banner) and the page (main). The shortcuts are defined in `src/models/shortcuts.ts`, the key handling is in `src/ui/keyboard.tsx`, and pages offer their Save / New / Print actions with `usePageShortcut` (`src/state/ShortcutsContext.tsx`). The menu bar lists the same shortcuts.

Metro picks the `.web.ts(x)` files for the desktop build, so the phone app is unchanged. `desktop/launch.js` starts Electron with `ELECTRON_RUN_AS_NODE` removed, because editors built on Electron (such as VS Code) can set it and make Electron run as plain Node. Packaging (`desktop/stage.js` + `desktop/electron-builder.json`) ships only the Electron scripts and the web build, with no `node_modules`.

## Tests and coverage

```sh
npm test                    # all Jest suites (the Expo app's and the web app's)
npm test -- --coverage      # plus coverage: text summary, and HTML in coverage/lcov-report/index.html
npm run test:e2e            # Playwright: the web app's critical flows in Chrome, Firefox and Safari (WebKit)
```

Jest runs two projects: **app** (`__tests__/`, the Expo app on jest-expo) and **web** (`web/__tests__/`, the web app in a browser DOM, jsdom, with React Testing Library; config in `web/jest.config.cjs`). One coverage report covers both `src/` and `web/src/`.

### The Expo app (`__tests__/`)


| Suite | Kind | Covers |
| --- | --- | --- |
| `accountsAndAuth-test.ts` | unit | password hashing, creating accounts, signing in, password reset, profile, the Plaid sandbox client, the composed app on SQLite |
| `featureServices-test.ts` | unit | bill reminders, managing budgets, recurring expenses, savings goals, linking sandbox banks |
| `bankFeatures-test.ts` | unit / integration | bank data sync, transactions, statements, bills and recurring payments, expected income (Plaid responses replayed) |
| `repositories-test.ts` | unit | SQLite storage on the real schema (in-memory database) |
| `authFlow-test.tsx` | RNTL + navigation | sign in, create account → onboarding → connect bank → Home, reset password |
| `homeAndTransactions-test.tsx` | RNTL + navigation | Home links, the tab bar, search and filters, transaction details |
| `budgetsAndBills-test.tsx` | RNTL | budgets (create, edit, delete), bills (mark paid, add, pause, delete) |
| `settingsAndTools-test.tsx` | RNTL + navigation | settings toggles and reminders, profile, accounts, notifications, goals, cash flow, spending, statements |
| `layoutAndSnapshots-test.tsx` | unit + RNTL + snapshot | phone/tablet layouts, snapshots of shared components and screens |
| `keyboard-test.ts` | unit | keyboard shortcuts (keys per platform, menu commands, the shortcuts list), search destinations, page Save / New / Print actions |
| `keyboardDom-test.tsx` | DOM (jsdom + react-native-web) | desktop keyboard support in a real DOM: arrow keys in tab lists / radio groups / list boxes, Space, Enter on links, Tab going round a dialog, focus returning after a dialog, the focus ring, the shortcut listener (also while typing in a field), mouse Back / Forward, Electron menu commands |
| `desktopDatePicker-test.tsx` | DOM (jsdom) | the desktop date field by keyboard: typing or ↑ ↓ edits, Enter sets, Esc cancels, no calendar pop-up when opened from the keyboard |
| `journeyController-test.tsx` | DOM (jsdom) | Back and Forward on the sign-in and sign-up pages |
| `asyncData-test.tsx` | DOM (jsdom) | a page keeps its content (and the focused control) while its own controls load other data |
| `notice-test.tsx` | DOM (jsdom + react-native-web) | messages at the top of the screen: read out politely, closed with their button, the time paused while focused, kept until closed with "Keep messages on screen" |
| `a11yDom-test.tsx` | DOM (jsdom + react-native-web) | the desktop accessibility fixes from an axe scan: controls named by their visible text, page titles as `<h1>`, progress bars, radios' checked state, dialog backdrops, data tables as ARIA tables (column and row headers, cells, a row's button in its row header and its actions in a cell of their own) |
| `a11yContrast-test.ts` | unit | WCAG contrast ratios for every text / background pair, borders, switch tracks, chart lines and the focus ring, in all four palettes (standard, high contrast, each in colorblind mode) |
| `a11yNames-test.tsx` | RNTL + navigation | every screen (26 routes), in the phone and the desktop layout: each control, text field, image, group, table and region has an accessible name |
| `a11yWidgets-test.tsx` | DOM (jsdom + react-native-web) | charts' text alternatives and patterns, bar state, switches and radio groups by keyboard, the Settings and Notifications pages' names, roles and states, and focus after keyboard shortcuts |
| `comparison-test.ts` | unit | Monthly Comparison: months, totals, CSV / PDF export following the Customize choices, saved choices per user, category rules |
| `desktop-test.ts` | unit | the Electron desktop repositories and bridge |
| `desktopScreens-test.tsx` | RNTL + navigation | every page in the desktop layout; transactions, budgets, bills, notifications; Monthly Comparison rows, periods, downloads and the Customize panel |
| `desktopShell-test.tsx` | RNTL + navigation | the desktop frame: sidebar, breadcrumb, top-bar search box, notifications, profile, the shortcuts list, and each keyboard command |

### The web app (`web/__tests__/`, React Testing Library)

| Suite | Kind | Covers |
| --- | --- | --- |
| `journey-test.tsx` | RTL + router | sign in (and back to the page you opened), create account (every field's error, focus on the first), onboarding, connect bank, reset password, the 404 page |
| `home-test.tsx` | RTL + router | Home (spending, accounts, transactions, budget, bills, trends, tools, Sync), Accounts, Add account |
| `activity-test.tsx` | RTL + router | Transactions (search, clear, filters), a transaction (categories, budget, note), Spending and a category |
| `budgetsAndBills-test.tsx` | RTL + router | budgets (overview, months, form with validation, edit, delete after confirming, manage); bills (upcoming / recurring, add, edit, delete from the menu, pause / resume, mark paid, Esc and focus) |
| `tools-test.tsx` | RTL + router | savings goals (form, add money), cash flow (range, scenario, expected income added and removed), trends, Monthly Comparison (periods, compact, CSV / PDF, Customize) |
| `account-test.tsx` | RTL + router | notifications (filters, open, mark all read), settings (every switch restyles the app, reminders, sign out, delete account), profile, statements |
| `shell-test.tsx` | RTL + router | navigation at 375 / 768 / 1440 px (tab bar + More drawer, rail, sidebar) and on resize; the search combobox by keyboard; shortcuts (Ctrl + 1–9, Ctrl + K, ?, Ctrl + N); offline / update / install banners; notices; focus after navigating |
| `components-test.tsx` | RTL | reusable components and state: goal cards, AsyncContent, Modal (Esc, backdrop, focus back), confirm / choose / prompt dialogs, notices (pause on hover and focus), page shortcuts, money and status, charts, buttons, icons, list rows, segmented control, hooks (`useLayout`, `useElementWidth`, `useDocumentTitle`) |
| `platform-test.ts` | unit | the browser repositories: IndexedDB store, SQLite saved to it (bursts, transactions, a failed save tried again), the AES-GCM vault, notifications, statements (CSV download, PDF print), Plaid fetch (base path, forwarding, linking off, offline copy) |
| `browser-test.tsx` | unit + RTL | the service worker in production (register, offline-ready, an update and "Update now", a reminder opening its page), the navigator on React Router (every target, Back within a stage), the composition root |
| `main-test.tsx` | RTL | the entry: one tab at a time (Web Lock), and without Web Locks |
| `smoke-test.tsx` | RTL | the app opens |

The web tests render the real app (`App`, React Router, every page) on the same test services as the Expo tests. `web/test/` holds their setup: a resolver that swaps in the browser modules as the Vite build does, stand-ins for the browser APIs jsdom lacks (IndexedDB, WebCrypto, `<dialog>`, media queries for any width and pointer), and `setViewport()` to test the phone, tablet and desktop layouts.

### End to end (`web/e2e/`, Playwright)

`npm run test:e2e` builds the web app, serves it with `vite preview` (the service worker only runs in a production build), and runs these flows in **Chromium, Firefox and WebKit** (Safari's engine); see `playwright.config.ts`:

| Flow | Spec |
| --- | --- |
| 1. Getting started: sign up with validation, onboarding, Home; sign out and in; a link opened while signed out | `account.spec.ts` |
| 2. A recurring bill: added (validated), kept on the device across visits, edited, deleted after confirming | `money.spec.ts` |
| 3. A budget and a savings goal: created, shown, money added in a dialog, removed | `money.spec.ts` |
| 4. Responsive: tab bar + More drawer at 375 px, rail at 768 px, sidebar with search and shortcuts at 1440 px; no sideways scrolling; targets of 24 px+ (44 px+ on a touch screen) | `responsive.spec.ts` |
| 5. Installable and offline: the manifest; the whole app cached; offline it opens, signs in and shows the saved data | `offline.spec.ts` |

The 44 px touch-target check runs in Chromium only (only Chromium can emulate a touch-only pointer), so it's skipped in Firefox and WebKit. Each test starts in a new browser profile, and the HTML report is in `playwright-report/` (`npx playwright show-report`).

### Coverage

Coverage at the time of writing, over `src/` and `web/src/`: **91.9% statements, 83.6% branches, 90.8% functions, 93.9% lines** (638 tests in 35 suites; `web/src` alone: 97% statements, 90% branches). `npm test -- --coverage` fails if any of the four drops below **75%** (`coverageThreshold` in `package.json`), and writes the HTML report to `coverage/lcov-report/index.html`. The Expo app's own figures from before the web app are in [docs/test-coverage-report.md](docs/test-coverage-report.md).

Tests run the real services on an in-memory SQLite database (sql.js), with Plaid replayed from responses recorded from the sandbox (`__tests__/fixtures/plaid_sandbox`). "Today" is fixed to the recording date, 12 October 2026. Screen tests open the actual routes (`src/views/routes`) with Expo Router's `renderRouter`. Nothing in the tests calls Plaid.

To update snapshots after an intended UI change, run `npx jest -u`, and check the diff in `__tests__/__snapshots__` before committing.

## Security analysis

- **Static analysis:** `eslint-plugin-security` (recommended rules) runs as part of `npm run lint`.
- **Dependencies:** `npm run audit` checks the packages that ship in the app.
- **App design:** passwords are stored as salted PBKDF2 hashes, and Plaid access tokens live in the platform secure store (Keychain / Keystore). Only Plaid's sandbox host is reachable, and no secrets are in the code or builds.

[SECURITY.md](SECURITY.md) has the findings and how each was handled.

## Compared with the Flutter version

The Flutter version was removed from this repository; it is still available in the git history (the `flutter/pace` folder before the consolidation).

| | Flutter | React Native (this app) |
| --- | --- | --- |
| Language / UI | Dart, Material widgets | TypeScript, React Native core components + `react-native-svg` |
| Architecture | MVCS + repositories | The same MVCS + repositories, file for file (`xxx_view.dart` + `screens/xxx_screen.dart` became `XView.tsx` + `screens/XScreen.tsx`) |
| Navigation | Navigator 2.0 (`app_navigator.dart`) | Expo Router / React Navigation (`navigation/appNavigator.ts`) |
| State | `ChangeNotifier` controllers + `ControllerScope` | `useXController` hooks + React Context |
| Storage | `sqflite`, `flutter_secure_storage` | `expo-sqlite`, `expo-secure-store` |
| Notifications | `flutter_local_notifications` | `expo-notifications` |
| Charts | `CustomPainter` | SVG (`react-native-svg`) |
| Accessibility | `Semantics` widgets | `accessibilityRole` / `Label` / `State` props |
| Tablet layout | Phone layout scaled | Centered content, and a two-column dashboard from 768 dp |
| Sign in | Username/password **or Google** | Username/password only (Google sign-in not ported yet) |
| Tests | `flutter_test` | Jest + React Native Testing Library, plus snapshot tests |
| Source size | ~17,500 lines of Dart in 204 files | ~12,600 lines of TypeScript in 205 files |

[`docs/framework-comparison.md`](docs/framework-comparison.md) is the full write-up.

## How it's organised

Pace follows **MVCS** (Model, View, Controller, Service) with the **repository pattern** for data access, like the Flutter version:

```
src/
  models/        M: plain data types (no logic beyond small helpers)
  views/         V: one view per screen (XView.tsx) that connects its controller to its screen
    screens/       the UI for each screen (XScreen.tsx): renders what its controller gives it, nothing else
    routes/        Expo Router's routes (its `root`, set in app.json): each reads URL params and renders a view
  controllers/   C: one controller hook per screen (state, service calls, dialogs, navigation); base/ has the shared helpers
  services/      S: business rules (auth, budgets, bills, cash flow, statements…), behind interfaces
  repositories/  data access behind interfaces: SQLite (expo-sqlite), secure store, Plaid sandbox API, notifications, file saving
  navigation/    appNavigator.ts: navigation as a service, the only code that knows the routes
  state/         React contexts: Services, Session, Preferences (palette), Notice (snackbar), Dialog
  ui/            theme, shared components, SVG charts, nav bar
  utils/         small helpers any layer can use (events, dates)
__tests__/       service, repository and screen tests; Plaid fixtures in __tests__/fixtures
```

As in the Flutter version (`views/*_view.dart` + `views/screens/*_screen.dart`), each screen is a view, a screen and a controller, plus its route. For example, Savings goals is:
- `views/routes/goals.tsx`: the `/goals` route, which renders `<GoalsView />`
- `views/GoalsView.tsx`: `<GoalsScreen controller={useGoalsController()} />`
- `controllers/goalsController.ts`: loads goals from `GoalService`, asks for and checks a contribution, and opens the goal form
- `views/screens/GoalsScreen.tsx`: draws the list, calling `controller.contribute(goal)` when a button is pressed

How the layers depend on each other:
- **Routes** only read URL parameters and render a view. Views get those parameters as props.
- **Screens** never call services, navigate or touch the session. They get data and actions from their controller (a prop).
- **Controllers** never render and hold no business rules. They keep screen state, call services through `ServicesContext`, and navigate through `useAppNavigator()`. Validation, calculations and decisions (what a trend links to, how categories change, when reminders are rescheduled…) are in services.
- **Services** never know about screens. They see repositories only as interfaces (`import type`).
- **`services/appServices.ts`** is the composition root. `createRepositories()` picks the implementations (SQLite, secure store, Plaid sandbox), and `createApp()` builds the services from them. Tests swap in in-memory or recorded ones.

`npm run lint` enforces these rules with ESLint import restrictions (`eslint.config.js`).

- **State.** Controllers get services from `ServicesContext`. Who is signed in, and how far through sign-up they are, lives in `SessionContext`, which decides which routes are reachable through `Stack.Protected`. Display preferences (high contrast, colorblind mode) live in `PreferencesContext` and restyle the whole app at once. Notices and dialogs are contexts as well.
- **Storage.** Accounts, budgets, goals, bills, expected income, notes and categories are stored in on-device SQLite. Passwords are stored as PBKDF2 hashes. Plaid access tokens are kept in the secure store, not the database.
- **Bill reminders.** Reminders are local notifications at 9 AM on the day chosen in Settings. Settings also has **Send a test reminder**.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| iOS app closes right after opening on iOS 27 | iOS 27 requires the "scene" app life cycle. `plugins/withSceneLifecycle.js` (listed in `app.json`) adds it whenever the native project is generated, so regenerate with `npx expo prebuild --clean --platform ios`. |
| `pod install` fails with `Unicode Normalization not appropriate for ASCII-8BIT` | Run `export LANG=en_US.UTF-8` first. |
| iOS build fails with `/Users/.../UMGC: No such file or directory` | React Native's iOS bundling script breaks on folder names with spaces. Clone the repo into a path without spaces (e.g. `~/code/SWEN661-BudgetWise`). |
| Expo Go shows "native module not found" / crypto errors | Pace uses `react-native-quick-crypto` and other native modules that Expo Go doesn't bundle. Use a development build: `npm run android`. |
| `npm run android` can't find a device | Start an emulator in Android Studio (Device Manager), or plug in a phone with USB debugging on, and check `adb devices`. |
| `SDK location not found` / `ANDROID_HOME` | Set `ANDROID_HOME` (macOS: `export ANDROID_HOME=$HOME/Library/Android/sdk`), or create `android/local.properties` with `sdk.dir=...`. |
| Changed `app.json` or added a native package, and nothing changed | Regenerate the native project: `npx expo prebuild --clean`, then `npm run android`. |
| Metro serves old code | `npx expo start -c` clears the bundler cache. |
| Linking a bank says the keys are invalid | Use the **Sandbox** secret, not Production. Re-enter the keys on Profile. |
| Screens are empty right after linking | Plaid's sandbox takes a few seconds to prepare transactions, and Pace keeps re-checking until they're ready. Tap **Sync now** on Home if needed. |
| Bill reminders don't appear | Allow notifications for Pace in system settings, then use **Settings → Send a test reminder**. |
| Version mismatch warnings | `npx expo install --fix`, then `npx expo-doctor`. |
| A snapshot test fails after a UI change | If the change was intended, run `npx jest -u` and review the snapshot diff. |
| `eas build` asks for a project ID | Run `npx eas-cli@latest init` once (it needs an Expo account). |
