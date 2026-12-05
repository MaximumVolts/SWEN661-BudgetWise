# Accessibility and cross-browser testing: Pace for the web

The web app at https://maximumvolts.github.io/SWEN661-BudgetWise/, tested against WCAG 2.2 level AA, in Chrome, Firefox and Safari's engine.

| Requirement | Result | Evidence |
| --- | --- | --- |
| axe DevTools: fix all violations | **0 issues** on 12 pages and states (the extension). axe-core: **0 violations** on 67 pages and states × 3 browsers | [axe DevTools screenshots](#axe-devtools-the-extension), [axe report](accessibility/axe-report.html) |
| WAVE: fix all errors | **0 errors, 0 contrast errors** on 13 pages and states (the extension) | [WAVE screenshots](#wave) |
| Lighthouse Accessibility 90+ | **100**, mobile and desktop | [Lighthouse screenshots](#lighthouse) |
| Keyboard: the whole site | Automated in 3 browsers, plus a manual pass | `web/e2e/keyboard.spec.ts`; [Keyboard](#keyboard-navigation) |
| Screen reader | NVDA 2026 on the live site: what it says, page by page; recorded in the video | [Screen reader (NVDA)](#screen-reader-nvda) |
| Semantic HTML | Landmarks and heading outline checked on every page, in 3 browsers | `web/e2e/semantics.spec.ts`; [Semantic HTML](#semantic-html) |
| ARIA | Patterns listed, references checked | [ARIA](#aria) |
| Focus management | Dialogs, sheets, drawer and panels hold focus and return it; tested in 3 browsers | [Focus management](#focus-management) |
| Video (3–5 min) | **[nvda-keyboard-demo.mp4](accessibility/nvda-keyboard-demo.mp4)**: keyboard only, with NVDA's voice and its Speech Viewer | [The video](#the-video-keyboard-only-with-nvda) |
| Chrome, Firefox, Safari, Edge | Chromium, Firefox and WebKit run every test. Edge shares Chrome's engine | [Cross-browser](#cross-browser-testing) |

Run it all with `npm run test:a11y` (axe, keyboard and semantics in the three browsers, then the report). `npm run test:e2e` runs those plus the user-flow tests.

## Automated testing

### axe

[axe-core](https://github.com/dequelabs/axe-core) 4.14 is the engine inside axe DevTools. Playwright runs it (`web/e2e/a11y.spec.ts`) with every WCAG 2.0, 2.1 and 2.2 A and AA rule, plus axe's best practices. It checks **67 pages and states** in each of Chromium, Firefox and WebKit, signed in with replayed Plaid sandbox data, so pages have real content:

- **Signed out:** sign in, create account, reset password (both steps), each also with its form errors showing; onboarding; connect bank.
- **Every signed-in page:** Home, Accounts, Add account, Transactions and a transaction, Spending and a category, Budgets, a budget category, the budget form, budget categories, Bills (upcoming and recurring), a bill, the bill form, Monthly Comparison, Savings goals, the goal form, Cash flow, the expected income form, Trends, Notifications, Settings, Profile, Statements, and the 404 page.
- **Every kind of dialog:** a choice sheet, a confirmation, a text prompt, the Customize panel (both tabs), keyboard shortcuts, search results, a notice.
- **The palettes:** high contrast, colorblind, and both, on five pages each.
- **The layouts:** tablet (768 px) and phone (375 px), including the More drawer.

**Result: 0 violations in every browser.**

![axe audit: 0 violations in Chrome, Firefox and Safari (WebKit), 67 pages and states each](accessibility/axe-summary.png)

Every state is listed in [accessibility/axe-report.html](accessibility/axe-report.html), and as an image in [accessibility/axe-all-states.png](accessibility/axe-all-states.png).

**"Needs review" items.** axe's only "needs review" items are the icon glyphs ("Element content contains only non-text characters"). axe can't measure contrast for icon-font characters. They're decorative (`aria-hidden`) and drawn in the same colour as the text next to them, which passes.

**axe measures each state once it has settled.** Dialogs and notices fade in, and tabs change colour as they're chosen. The first run measured some of them mid-fade and reported contrast failures that aren't what anyone sees. The audit now waits for animations to finish, as a person would.

### axe DevTools (the extension)

Deque's [axe DevTools](https://www.deque.com/axe/devtools/) extension (4.141, axe-core 4.13) ran in Chromium on the **live site**, signed in with a linked (replayed) sandbox bank, a budget, a bill and a goal. Its free **Scan full page** (WCAG 2.1 AA) found **0 issues on every page**: sign in, Home, Transactions, Spending, Budgets, Bills, Monthly Comparison, Savings goals, Cash flow, Settings, Profile, and Bills with its actions dialog open.

![axe DevTools on Bills with a dialog open: Total issues 0](accessibility/axe-devtools/13-dialog.png)

All 12 screenshots are in [accessibility/axe-devtools/](accessibility/axe-devtools/). Each shows the page with the axe DevTools panel beside it.

How they were made: `web/scripts/axe-devtools-screenshots.mts` loads the extension into Playwright's Chromium and opens DevTools on the axe panel. It presses **Scan full page** (or **Re-run scan**, then **Ready**) through the DevTools protocol, then captures the window from the screen. The extension's one-time welcome (a role, and Deque's terms) was answered by hand.

### WAVE

WebAIM's [WAVE extension](https://wave.webaim.org/extension/) (3.3.4) ran in Chromium on the live site, on the same signed-in pages, the sign-up pages, and a dialog. On **all 13** it reports **0 errors and 0 contrast errors**, with an AIM score of 10 (9.9 on Monthly Comparison).

![WAVE on Home: 0 errors, 0 contrast errors](accessibility/wave/03-home.png)

All 13 screenshots are in [accessibility/wave/](accessibility/wave/). `web/scripts/wave-screenshots.mts` loads the extension and starts it as its toolbar button does, by calling its service worker's `runWave`. It reads WAVE's own counts from its panel, then saves a screenshot.

WebAIM's [WAVE web tool](https://wave.webaim.org/) can't do this: it evaluates a page as the server sends it, without running the app, so it only sees the empty starting page.

WAVE's alerts, which aren't errors:
- **"Possible heading"**: bold, capitalised labels such as "SPENT THIS MONTH" on Home, and the summary cards on Monthly Comparison (4). They're labels of the figures under them, not section headings; each section has a real heading.
- **"Noscript element"**: the message shown when JavaScript is off.

Every WAVE **error** type is also covered by an automated check that runs in all three browsers on every build:

| WAVE error | Checked by |
| --- | --- |
| Missing alternative text; linked image or image button missing alt | axe `image-alt`, `input-image-alt`, `role-img-alt` (the app's only images are the inline SVG logo and charts, all named) |
| Missing form label; empty form label | axe `label`, `select-name` |
| Empty button; empty link | axe `button-name`, `link-name` |
| Empty heading; empty table header | axe `empty-heading`, `empty-table-header` |
| Very low contrast | axe `color-contrast`, in all four palettes |
| Broken ARIA reference | `semantics.spec.ts`: every `aria-labelledby`, `-describedby`, `-controls` and `-activedescendant` points at an element that exists. **This found one**, fixed below |
| Broken ARIA menu | No ARIA menus are used. Menus are dialogs with buttons |
| Language missing or invalid | `<html lang="en">`; axe `html-has-lang`, `html-lang-valid` |
| Missing or uninformative page title | Each page's title is its heading ("Budgets · Pace"); axe `document-title`, checked in `semantics.spec.ts` |
| Broken skip link | `keyboard.spec.ts`: the skip link is the first stop, and moves focus to the page content |

### Lighthouse

Lighthouse scores **100 for Accessibility**, and also for Performance, Best Practices and SEO, on mobile and desktop, for the live site (full reports in [lighthouse/](lighthouse/)).

**Mobile:**

![Lighthouse mobile: Accessibility 100](lighthouse/mobile-scores.png)

**Desktop:**

![Lighthouse desktop: Accessibility 100](lighthouse/desktop-scores.png)

### What the audits found, and what was fixed

| Found | WCAG | Fix |
| --- | --- | --- |
| The profile button showed the initials "AL" but was named "Profile: Ada Lovelace", so a speech-input user couldn't say what they see | 2.5.3 Label in Name | The initials are decoration, and the name comes from text in the button ("Profile: Ada Lovelace"), with no `aria-label` override |
| Transaction rows were named "Uber, …, spent 5.40 dollars", which doesn't match the visible "−$5.40" | 2.5.3 Label in Name | The row's name is its visible text, with a hidden "Spent" or "Received" before the amount |
| Two search landmarks with no name on Transactions | Best practice (landmarks) | Named "Pace" (the top bar) and "Transactions" |
| The keyboard shortcuts list scrolls, but nothing in it could be focused, so the keyboard couldn't scroll it | 2.1.1 Keyboard | The list is a named, focusable region |
| The search box's `aria-controls` pointed at its results list while that list wasn't on the page (a WAVE "Broken ARIA reference" error) | 4.1.2 Name, Role, Value | `aria-controls` is set only while the results are shown |
| Every day on Transactions was a named region, 30 or more landmarks, which floods a screen reader's landmarks list | Best practice | Days are headings (h2), not landmarks |
| Text fields and the search box showed focus with only a 1 px ring | 2.4.7 Focus Visible (and 2.4.13) | The same 3 px ring as every other control, round the field's box |
| A native modal dialog lets Tab leave for the browser's toolbar after its last control. In Safari, whose Tab skips links by default, it left from the Close button of the More drawer | 2.4.3 Focus Order (expected behaviour) | Dialogs move focus themselves: Tab and Shift+Tab go round their controls in every browser |

## Manual testing

### Keyboard navigation

`web/e2e/keyboard.spec.ts` uses **only the keyboard** after the first page load, in all three browsers:
- **Skip link:** it's the first stop on every signed-in page, and Enter moves focus to the page content.
- **Visible focus:** on seven main pages, every stop shows a focus indicator. No positive `tabindex` changes the order.
- **A whole journey:**
  1. Sign up with Tab, typing, arrow keys in the security-question menu, and Enter to submit.
  2. Skip onboarding, then "Not now" (Space).
  3. Open Bills, and switch Upcoming/Recurring with the arrow keys.
  4. Add a bill (every field), with Space choosing the kind and arrows choosing the category.
  5. Open its menu with Enter. Esc closes it and focus returns to the menu button.
  6. Delete it from the menu, then confirm in the alert dialog.
- **Widgets:**
  - **Search:** Ctrl+K goes to the search box; ↓ and ↑ move through results (`aria-activedescendant`); Enter opens one.
  - **Switches:** Space toggles them.
  - **Segmented controls:** the arrow keys choose.

For your manual pass, the keys are:

| Key | Does |
| --- | --- |
| Tab / Shift+Tab | Next / previous control. On a signed-in page: skip link, sidebar, top bar (search, notifications, shortcuts, profile), then the page |
| Enter | Follow a link, press a button, submit a form |
| Space | Press a button, toggle a switch or checkbox |
| ↑ ↓ ← → | Move within a radio group or segmented control, a select, or search results |
| Esc | Close a dialog, sheet, drawer or panel (focus returns to what opened it); clear and leave the search box |
| Ctrl + 1–9 | Home, Transactions, Spending, Budgets, Bills, Comparison, Goals, Cash flow, Trends |
| Ctrl + K | The search box |
| Ctrl + , | Settings |
| ? | The list of keyboard shortcuts |
| Ctrl + N / S / P | New / Save / Print on pages that have them |

On a Mac, use ⌘ instead of Ctrl.

### Screen reader (NVDA)

NVDA is installed on this PC (`C:\Program Files\NVDA`). Start it with Ctrl+Alt+N. Pace is built to be read like this:

| Where | NVDA says (roughly) |
| --- | --- |
| A page opens | The page title, then focus goes to the main region. Each page has one h1 (H jumps to headings) |
| Landmarks (D, or Insert+F7 → Landmarks) | Main navigation, banner, breadcrumb, search "Pace", main, and named regions such as "Accounts", "Your budget" |
| A form error | The notice "Please fix the 3 highlighted fields." is read out (a polite live region), focus moves to the first field, and it's read as "Name, edit, invalid entry, Enter your name" |
| A switch in Settings | "High contrast, switch, off, Darker text and stronger outlines." Space reads "on" |
| A segmented control | "Upcoming, radio button, checked, 1 of 2" |
| A transaction row | "Uber, Transportation · Plaid Checking, Spent −$5.40, button" |
| A budget's progress bar | "Food: $312 of $400, progress bar, 78" |
| A chart | "Spent this month: $312.40, $40 less than last month, graphic" (the chart's text alternative) |
| A dialog | "Actions for Rent, dialog", then its first choice. Tab stays in the dialog; Esc closes it and NVDA reads the button focus returns to |
| A confirmation | "Delete the Food budget?, alert dialog", with its message |
| The search box | "Search transactions or go to a page, combo box". Type, then ↓ and ↑ read each result ("Go to Budgets"); Enter opens it |
| A notice | Read out once (a polite live region), without moving focus |

### The video: keyboard only, with NVDA

**[accessibility/nvda-keyboard-demo.mp4](accessibility/nvda-keyboard-demo.mp4)**, about 3½ minutes, 1920×1080, with NVDA's voice. It shows the live site in Chromium with **NVDA's Speech Viewer** beside it, which shows each thing NVDA says as text. NVDA's focus highlight is on, and the mouse isn't used. In order:

1. **Sign in.** NVDA reads the page. Tab to "Create an account", Enter.
2. **Create an account, empty.** Enter on the empty form: NVDA reads the error notice, and focus lands on Name ("Name, edit, invalid entry, Enter your name").
3. **Fill it in.** Arrow keys choose the security question; Enter submits.
4. **Onboarding.** A priority chip with Space ("toggle button, pressed"), the pay option with the arrow keys, Continue.
5. **Connect bank.** The consent checkbox with Space, then Connect test bank (the sandbox bank, replayed).
6. **Home.** NVDA's **D** moves landmark to landmark, and **H** heading to heading.
7. **Bills (Ctrl+5).** The arrow keys switch Upcoming to Recurring ("radio button, checked, 2 of 2").
8. **Add a bill.** Every field by keyboard: Space for the kind, the date, ↓ for the category, Enter to add.
9. **Its menu (a dialog).** NVDA reads the dialog; Tab goes round inside it; Esc closes it and focus returns to the menu button.
10. **Delete.** The confirmation is read as an alert dialog with its question; Tab to Delete, Enter.
11. **Transactions (Ctrl+2).** A row is read with its amount ("Uber, Transportation · Plaid Checking, Spent −$5.40, button").
12. **Settings (Ctrl+,).** The High contrast switch toggled with Space ("switch, on"), and the app restyles.
13. **Search (Ctrl+K).** Type "bud"; ↓ reads each result; Enter opens Budgets.
14. **The keyboard shortcuts list.** The dialog, then Tab into its scrollable list.
15. **The phone layout.** A phone-width screen: the bottom tab bar, and More opens a drawer that keeps focus; Esc closes it.

**How it was recorded:** `web/scripts/a11y-video/record.mts`. In detail:
- **NVDA:** the installed NVDA 2026 runs with a copy of your settings (no welcome dialog, Speech Viewer and focus highlight on); your own settings aren't changed.
- **Keystrokes:** they go through Windows' `SendInput` (`Keys.cs`), so NVDA handles them as it does a person's. Playwright only opens the browser and checks focus before each step.
- **Capture:** ffmpeg records the screen, and `LoopbackRecorder.cs` records the speakers (NVDA's voice) through WASAPI loopback.

To record it again, on Windows with NVDA installed:
1. Compile the two C# tools with `csc.exe`, which comes with Windows.
2. Run `node web/scripts/a11y-video/record.mts <tools folder> <ffmpeg bin folder>`.
3. Don't touch the keyboard or mouse for about 5 minutes.

### Semantic HTML

`web/e2e/semantics.spec.ts` checks every page in all three browsers:
- `<html lang="en">`, and a title naming the page;
- one `<main>`, a top-level `<header>` (banner), and every `<nav>` named;
- exactly one `h1`, first, with no skipped heading levels;
- no clickable `div`s or `span`s, since every control is a real `<button>`, `<a href>`, `<input>` or `<select>`;
- no ARIA reference pointing at a missing element.

The elements used:
- **Structure:** `header`, `nav` (Main, Breadcrumb, More), `main`, `aside` ("About Pace" on the sign-up pages), `section` with a heading for each page area, `form` with names, `fieldset`/`legend` for groups of fields.
- **Content:**
  - lists for lists (`ul`/`ol`, the sign-up steps as an `ol`);
  - `dl` for details and shortcut keys;
  - a real `table` with `caption`, `th scope="col"` and row headers for Monthly Comparison;
  - `kbd` for keys.
- **Dialogs and controls:** the native `dialog` for every dialog, plus real buttons, links and form controls.

| Page | Landmarks | Headings |
| --- | --- | --- |
| Sign in | complementary "About Pace", main, form "Sign in" | "Welcome back" (h1) |
| Create account | complementary "About Pace", main, form "Create account" | "Start your Pace account" (h1) |
| Onboarding | complementary "About Pace", main, form "Your priorities" | "What should Pace help with?" (h1) |
| Connect bank | complementary "About Pace", main | "Connect your bank" (h1) |
| Home | navigation "Main", banner, navigation "Breadcrumb", search "Pace", main, regions "Accounts", "Recent transactions", "Your budget", "Upcoming bills", "More tools" | h1 "Home", 5 h2 |
| Transactions | (the frame) plus search "Transactions" | h1, an h2 for each day |
| Spending | (the frame) plus region "By category" | h1, h2 |
| Bills | (the frame) plus a region for each group ("This week"…) | h1, h2 |
| Cash flow | (the frame) plus region "Breakdown" | h1, 2 h2 |
| Settings | (the frame) plus regions "Accounts & data", "Display", "Notifications", "App" | h1, 4 h2 |
| Profile | (the frame) plus region and form "Your details", region "Bank connections" | h1, 2 h2 |
| Statements | (the frame) plus form "Statement", region "Preview" | h1, h2 |

"The frame" is navigation "Main", banner, navigation "Breadcrumb", search "Pace" and main, on every signed-in page.

### ARIA

ARIA is used only where HTML has no element for the job, following the WAI-ARIA Authoring Practices patterns:

| Pattern | Where | ARIA |
| --- | --- | --- |
| Combobox with a listbox | The top-bar search | `role="combobox"`, `aria-expanded`, `aria-controls` (only while open), `aria-autocomplete="list"`, `aria-activedescendant`; options with `aria-selected` |
| Dialog / alert dialog | Every dialog, sheet, panel and drawer (native `<dialog>`, modal) | `aria-labelledby` the title; `role="alertdialog"` for destructive confirmations |
| Switch | Settings, Customize, onboarding | `role="switch"`, `aria-checked`, `aria-labelledby` the label, `aria-describedby` the description |
| Radio group | Segmented controls (period, month, view, format) | `role="radiogroup"` with `aria-label` round native radios |
| Toggle buttons | Priority and category chips | `aria-pressed` |
| Disclosure | Comparison rows, the More button | `aria-expanded`; `aria-haspopup="dialog"` for buttons that open a dialog |
| Progress bar | Budgets, goals | `role="progressbar"`, `aria-valuenow/min/max`, `aria-label` with the amounts |
| Live regions | Notices, offline and update banners | `role="status"` (polite) |
| Loading | Pages and sections loading | `aria-busy="true"` on the loading region |
| Error messages | Form errors | `aria-invalid="true"`, `aria-describedby` the message, `role="alert"` for page-level errors |
| Current item | Sidebar and tab bar, the breadcrumb, sign-up steps | `aria-current="page"` / `"step"` |
| Charts | Home, Spending, Cash flow | `role="img"` with an `aria-label` that says what the chart shows (the numbers are also in the text) |
| Decorative | Icons, the avatar initials | `aria-hidden="true"` |

### Focus management

| Situation | What happens | Tested |
| --- | --- | --- |
| Opening a dialog, sheet, panel or drawer | Focus moves into it (the chosen option, or the first control) | Jest `components-test.tsx`; `keyboard.spec.ts` |
| Tab and Shift+Tab in one | Go round its controls and never leave. The page behind is inert | `keyboard.spec.ts` in 3 browsers (shortcuts list, confirmation, Customize panel, More drawer); Jest |
| Closing (Esc, Close, Cancel, backdrop) | Focus returns to the control that opened it | `keyboard.spec.ts`; Jest `components-test.tsx` |
| Moving to another page | Focus goes to the main region and the window scrolls to the top, so screen readers start at the new page | Jest `shell-test.tsx` |
| A form with errors | Focus goes to the first field with an error | Jest `journey-test.tsx`; `account.spec.ts` |
| Closing a notice from the keyboard | Focus goes to the page (not lost) | Jest `shell-test.tsx` |
| The search box | Esc clears it and leaves; Enter opens the active result | `keyboard.spec.ts` |

## Cross-browser testing

Every Playwright test runs in **Chromium** (Chrome), **Firefox** and **WebKit** (Safari's engine), against the production build:

| Test suite | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| User flows: sign-up, bills, budgets, goals, offline, install (`account`, `money`, `offline` specs) | pass | pass | pass |
| Responsive layouts and target sizes (`responsive.spec.ts`) | pass | pass (touch check: Chromium only) | pass (touch check: Chromium only) |
| axe audit, 67 states (`a11y.spec.ts`) | 0 violations | 0 violations | 0 violations |
| Keyboard and focus (`keyboard.spec.ts`) | pass | pass | pass (skip link: Chromium and Firefox) |
| Semantic HTML and ARIA (`semantics.spec.ts`) | pass | pass | pass |

Total: 78 tests pass, and 3 are skipped by design (see below).

**Edge** isn't installed on this PC. It uses the same Chromium engine as Chrome, so the Chromium results apply to its rendering, scripting and accessibility tree. To check it by hand, open the live site in Edge and repeat the keyboard pass.

### Browser-specific issues

| Issue | Browsers | Status |
| --- | --- | --- |
| **A first visit offered "Update now"** as if a new version were waiting. WebKit reports the first service worker as installed only after it has taken control, and the app took that for an update | WebKit (Safari) | **Fixed.** A worker is an update only if another one is already active. `offline.spec.ts` now checks a first visit in all three browsers |
| **Tab left dialogs** for the browser's toolbar after the last control. In Safari (Tab skips links by default) it left from the More drawer's Close button | All (native `<dialog>` behaviour); worst in Safari | **Fixed.** Dialogs move focus themselves, round their controls |
| Text fields and the search box had a weaker focus ring than other controls | All | **Fixed** (3 px ring round the box) |
| Safari's Tab skips links and buttons unless *Settings → Advanced → Press Tab to highlight each item* is on; Option+Tab always reaches them | Safari | Browser setting, documented above. Every control is a real link or button, so it works both ways |
| Firefox makes scrollable areas Tab stops (the sidebar's `<nav>` gets focus once when it scrolls) | Firefox | Firefox's own accessibility feature: it lets keyboard users scroll. No change |
| Date fields look and take typing differently (Chrome and Edge: segments and a calendar; Firefox: a calendar; Safari: a date wheel) | All | Native `<input type="date">`, labelled; the services check the value. No change |
| The keyboard shortcuts use ⌘ on a Mac and Ctrl elsewhere, chosen from `navigator.platform` | Safari / macOS | By design; the shortcuts list shows the right keys |
| The 44 px touch-target check needs a touch-only pointer, which only Chromium can emulate | Firefox, WebKit (test tool) | Checked in Chromium |
| Playwright's Firefox build crashes the page when the palette changes after axe has run in it. Without axe, the same steps never crash | Firefox (test tool) | Each palette is audited in a fresh page, set before scanning |
| Playwright's Firefox doesn't fire `online` after its offline emulation ends, for a page loaded offline | Firefox (test tool) | That one check reads `navigator.onLine` in Firefox |
| Playwright's WebKit on Windows never Tabs to links, even with Option+Tab (real Safari does) | WebKit (test tool) | The keyboard tests open sections with the shortcuts in WebKit; the skip-link test runs in Chromium and Firefox |
| Playwright can't intercept requests from a page a service worker controls | WebKit (test tool) | The audit runs with service workers blocked; offline has its own test |

No critical cross-browser bugs remain: every flow, layout, keyboard path and accessibility check passes in all three engines.
