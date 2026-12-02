// Jest's module resolver for the web tests: resolves modules the way web/vite.config.ts does, so
// the tests run the same code as the web build.
//  - Shared modules with a browser implementation (web/browserImplementations.json) get it.
//  - expo-crypto is the browser's own random bytes (web/src/platform/randomBytes.ts).
//  - sql.js runs its Node build: the same SQLite, loading its WebAssembly from disk
//    (web/test/sqlWasmUrl.cjs); other `file?url` imports and the icon font get a placeholder URL
//    (web/test/fileUrl.cjs).
const path = require('path');

const WEB = path.resolve(__dirname, '..');
const SHARED = path.resolve(WEB, '../src');
const SWAPS = require('../browserImplementations.json');

module.exports = (request, options) => {
  if (request === 'sql.js/dist/sql-wasm-browser.wasm?url') return path.join(__dirname, 'sqlWasmUrl.cjs');
  if (request.endsWith('?url') || request === 'pace:icon-font') return path.join(__dirname, 'fileUrl.cjs');
  if (request === 'expo-crypto') return path.join(WEB, 'src/platform/randomBytes.ts');
  if (request === 'sql.js') return require.resolve('sql.js/dist/sql-wasm.js');
  const resolved = options.defaultResolver(request, options);
  const key = path.relative(SHARED, resolved).split(path.sep).join('/');
  return SWAPS[key] ? path.join(WEB, SWAPS[key]) : resolved;
};
