import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, normalizePath, type Plugin, type ProxyOptions } from 'vite';

/**
 * Pace for the web: a Vite + React Router app that shares the Expo app's models, services,
 * repositories and controllers (src/), and brings its own views, navigation and browser
 * implementations (web/src/). Run with `npm run web` (see docs/web-app.md).
 *
 * Settings (environment variables, or a web/.env.<mode> file such as web/.env.pages):
 *  - PACE_BASE: the path the site is served from, e.g. /SWEN661-BudgetWise/ on GitHub Pages
 *    (default /). Every URL the app uses (pages, files, service worker, manifest) is under it.
 *  - VITE_PLAID_PROXY: where Plaid requests go, since Plaid doesn't accept them from web pages.
 *    Unset: <base>plaid on the same site, which the dev and preview servers forward to Plaid's
 *    sandbox. A URL: a forwarding service of your own. Empty: bank linking is off, and the app
 *    says so (the GitHub Pages build, since a static host can't forward requests).
 */

const WEB = import.meta.dirname;
const SHARED = path.resolve(WEB, '../src');

/**
 * Shared modules that have a browser implementation in web/src. Everything that imports them
 * (controllers, services) gets the browser one instead: the interface stays the same, so the
 * business logic is untouched. The keys are paths under src/, the values under web/. The Jest
 * resolver for the web tests (web/test/resolver.cjs) reads the same file.
 */
const BROWSER_IMPLEMENTATIONS = JSON.parse(readFileSync(path.resolve(WEB, 'browserImplementations.json'), 'utf8')) as Record<string, string>;

/** Native-only packages the web bundle must never contain (a shared module importing one is a bug). */
const isNativeOnly = (source: string) => {
  const name = source.startsWith('@') ? source.split('/').slice(0, 2).join('/') : source.split('/')[0];
  return ['react-native', 'expo'].some((p) => name === p || name.startsWith(`${p}-`)) || name.startsWith('@expo/') || name.startsWith('@react-native');
};

/** Swaps shared modules for their browser implementations, and stops native packages getting in. */
function browserImplementations(): Plugin {
  return {
    name: 'pace-browser-implementations',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer) return null;
      // Data files from those packages are fine (the icon font and its glyph map).
      if (isNativeOnly(source) && !/\.(ttf|json)(\?url)?$/.test(source)) {
        // expo-crypto is only used for random bytes, which the browser has natively.
        if (source === 'expo-crypto') return webFile('src/platform/randomBytes.ts');
        this.error(`"${source}" is native-only and can't be in the web app (imported by ${path.relative(WEB, importer)}).`);
      }
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved || resolved.external) return resolved;
      const key = path.relative(SHARED, resolved.id.split('?')[0]).split(path.sep).join('/');
      const swap = BROWSER_IMPLEMENTATIONS[key];
      return swap ? webFile(swap) : resolved;
    },
  };
}

/**
 * A file under web/ as a module id. Vite's ids use forward slashes on every OS: a Windows path
 * would be a second id for the same file, so a module (and its React context) would load twice.
 */
const webFile = (relative: string) => normalizePath(path.resolve(WEB, relative));

/**
 * The production page's Content Security Policy: only this site's own scripts, styles, fonts and
 * connections (plus the Plaid forwarding service, if it's on another site). 'wasm-unsafe-eval'
 * lets the SQLite WebAssembly compile; inline styles are allowed for printed statements. Not in
 * development, where Vite injects inline scripts for hot reloading.
 */
const csp = (plaidProxy: string | undefined) =>
  [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${plaidProxy && /^https:\/\//.test(plaidProxy) ? ` ${new URL(plaidProxy).origin}` : ''}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

function contentSecurityPolicy(plaidProxy: string | undefined): Plugin {
  return {
    name: 'pace-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp(plaidProxy)}" />`),
  };
}

/**
 * Writes the service worker (web/sw/service-worker.js) with the list of every file in this build,
 * so the whole app is cached on the first visit and works offline from then on. The cache name
 * changes whenever any file does, which is how the worker knows there's an update.
 */
function serviceWorker(): Plugin {
  const publicFiles = (dir: string, prefix = ''): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? publicFiles(path.join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`],
    );
  return {
    name: 'pace-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = [...Object.keys(bundle), ...publicFiles(path.resolve(WEB, 'public'))]
        .filter((f) => !f.endsWith('.map') && !['sw.js', '404.html', '.nojekyll'].includes(f))
        .sort();
      const template = readFileSync(path.resolve(WEB, 'sw/service-worker.js'), 'utf8');
      // The worker's own code counts too: a change to it alone is still a new version.
      const version = createHash('sha256').update(template);
      for (const name of files) {
        const out = bundle[name];
        version.update(name);
        if (out) version.update(out.type === 'chunk' ? out.code : out.source);
      }
      const source = template
        .replace('self.__PACE_VERSION__', JSON.stringify(version.digest('hex').slice(0, 12)))
        .replace('self.__PACE_PRECACHE__', JSON.stringify(['./', ...files], null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

/**
 * What static hosts such as GitHub Pages need: a 404.html that is the app itself, so a link straight
 * to a page (/bills, /bill/42) opens the app on that page instead of the host's "not found" page;
 * and .nojekyll, so GitHub serves every file exactly as built.
 */
function staticHosting(): Plugin {
  return {
    name: 'pace-static-hosting',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type === 'asset') this.emitFile({ type: 'asset', fileName: '404.html', source: index.source });
      this.emitFile({ type: 'asset', fileName: '.nojekyll', source: '' });
    },
  };
}

/**
 * Plaid doesn't accept requests from browsers (no CORS), so by default the web app sends them to
 * <base>plaid on its own site, and the dev and preview servers forward them to Plaid's sandbox.
 */
const plaidForwarding = (base: string): Record<string, ProxyOptions> => ({
  [`${base}plaid/`]: {
    target: 'https://sandbox.plaid.com',
    changeOrigin: true,
    rewrite: (p) => p.slice(`${base}plaid`.length),
    configure: (proxy) =>
      proxy.on('proxyReq', (req) => {
        // Plaid only needs the JSON body; nothing about the browser goes with it.
        for (const header of ['origin', 'referer', 'cookie']) req.removeHeader(header);
      }),
  },
});

/** A base path with a slash at each end ('/' for the site's root). */
const asBase = (value: string | undefined) => {
  const inner = (value ?? '').split('/').filter(Boolean).join('/');
  return inner ? `/${inner}/` : '/';
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, WEB, ['PACE_', 'VITE_']);
  const base = asBase(env.PACE_BASE);
  const forwarding = plaidForwarding(base);
  return {
    root: WEB,
    base,
    envDir: WEB,
    envPrefix: 'VITE_',
    publicDir: path.resolve(WEB, 'public'),
    plugins: [browserImplementations(), react(), serviceWorker(), contentSecurityPolicy(env.VITE_PLAID_PROXY), staticHosting()],
    server: { port: 5173, proxy: forwarding, fs: { allow: [path.resolve(WEB, '..')] } },
    preview: { port: 4173, proxy: forwarding },
    build: {
      outDir: path.resolve(WEB, 'dist'),
      emptyOutDir: true,
      sourcemap: true,
      // The SQLite engine's WebAssembly is ~650 KB on its own; it is cached by the service worker.
      chunkSizeWarningLimit: 800,
    },
  };
});
