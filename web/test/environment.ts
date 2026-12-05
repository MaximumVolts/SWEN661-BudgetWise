// The browser APIs the web app uses that jsdom (Jest's DOM) doesn't have, filled in before each
// web test file (web/test/jsdomEnvironment.cjs adds the ones Node has). Each stands in faithfully
// enough for the app's use; see web/test/browser.ts for the controls tests have over them
// (window width, pointer, reduced motion).
import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';

const g = globalThis as Record<string, unknown>;

/** What Vite puts in import.meta (see web/test/babelViteToJest.cjs). */
g.__PACE_IMPORT_META__ = { env: { BASE_URL: '/', MODE: 'test', DEV: true, PROD: false, SSR: false } };

// WebCrypto: jsdom only has getRandomValues; the app needs subtle (PBKDF2, AES-GCM, SHA-256).
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });

// ── Media queries: the window's width, the pointer and reduced motion, set by tests ──────────────
export interface ViewportState {
  width: number;
  coarse: boolean;
  reducedMotion: boolean;
}
const viewport: ViewportState = { width: 1440, coarse: false, reducedMotion: false };
g.__PACE_VIEWPORT__ = viewport;

const matches = (query: string) =>
  query.split(/\s+and\s+/).every((part) => {
    const [, feature, value] = /\(\s*([a-z-]+)\s*:\s*([^)]+?)\s*\)/.exec(part) ?? [];
    switch (feature) {
      case 'min-width':
        return viewport.width >= parseFloat(value);
      case 'max-width':
        return viewport.width <= parseFloat(value);
      case 'pointer':
        return (value === 'coarse') === viewport.coarse;
      case 'prefers-reduced-motion':
        return (value === 'reduce') === viewport.reducedMotion;
      default:
        return false;
    }
  });

type Listener = (e: { matches: boolean; media: string }) => void;
const lists = new Set<{ media: string; last: boolean; listeners: Set<Listener> }>();

window.matchMedia = (media: string) => {
  const entry = { media, last: matches(media), listeners: new Set<Listener>() };
  lists.add(entry);
  return {
    media,
    get matches() {
      return matches(media);
    },
    onchange: null,
    addEventListener: (_: string, l: Listener) => entry.listeners.add(l),
    removeEventListener: (_: string, l: Listener) => entry.listeners.delete(l),
    addListener: (l: Listener) => entry.listeners.add(l),
    removeListener: (l: Listener) => entry.listeners.delete(l),
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;
};

/** Tells every media query list whose answer changed (as a browser does on resize). */
g.__PACE_MEDIA_CHANGED__ = () => {
  Object.defineProperty(window, 'innerWidth', { value: viewport.width, configurable: true });
  for (const entry of lists) {
    const now = matches(entry.media);
    if (now === entry.last) continue;
    entry.last = now;
    for (const l of [...entry.listeners]) l({ matches: now, media: entry.media });
  }
};

// ── Layout and rendering APIs jsdom leaves out ──────────────────────────────────────────────────
class TestResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(el: Element) {
    const width = (el as HTMLElement).clientWidth || 480;
    this.callback([{ target: el, contentRect: { width, height: 200 } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}
g.ResizeObserver ??= TestResizeObserver;

class TestFontFace {
  status = 'unloaded';
  constructor(
    readonly family: string,
    readonly source: string,
  ) {}
  load() {
    this.status = 'loaded';
    return Promise.resolve(this);
  }
}
g.FontFace ??= TestFontFace;
Object.defineProperty(document, 'fonts', { value: { add: () => {}, status: 'loaded', ready: Promise.resolve() }, configurable: true });

// CSS.escape (the form finds a field by name with it).
g.CSS ??= { escape: (s: string) => s.replace(/([^\w-])/g, '\\$1'), supports: () => false };

// iframe.sandbox (a token list backed by the attribute), for the printed statement's frame.
if (!('sandbox' in HTMLIFrameElement.prototype)) {
  Object.defineProperty(HTMLIFrameElement.prototype, 'sandbox', {
    get(this: HTMLIFrameElement) {
      const tokens = () => (this.getAttribute('sandbox') ?? '').split(/\s+/).filter(Boolean);
      return {
        add: (...t: string[]) => this.setAttribute('sandbox', [...new Set([...tokens(), ...t])].join(' ')),
        contains: (t: string) => tokens().includes(t),
        get value() {
          return tokens().join(' ');
        },
      };
    },
  });
}

window.scrollTo = () => {};
Element.prototype.scrollIntoView = function scrollIntoView() {};

// <dialog>: jsdom has the element but not showModal/close or Esc to cancel.
const proto = HTMLDialogElement.prototype as HTMLDialogElement & { __escape?: (e: KeyboardEvent) => void };
proto.showModal = function showModal(this: typeof proto) {
  this.setAttribute('open', '');
  this.__escape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !this.hasAttribute('open')) return;
    const cancel = new Event('cancel', { cancelable: true });
    if (this.dispatchEvent(cancel)) this.close();
  };
  this.ownerDocument.addEventListener('keydown', this.__escape);
};
proto.show = function show(this: typeof proto) {
  this.setAttribute('open', '');
};
proto.close = function close(this: typeof proto, returnValue?: string) {
  if (this.__escape) this.ownerDocument.removeEventListener('keydown', this.__escape);
  if (!this.hasAttribute('open')) return;
  this.removeAttribute('open');
  if (returnValue !== undefined) this.returnValue = returnValue;
  this.dispatchEvent(new Event('close'));
};
