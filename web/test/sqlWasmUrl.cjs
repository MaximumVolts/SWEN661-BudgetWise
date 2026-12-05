// `sql.js/dist/sql-wasm-browser.wasm?url` in the web tests: the path of the WebAssembly that
// sql.js's Node build loads from disk (the web build gets a URL to the browser one instead).
module.exports = require.resolve('sql.js/dist/sql-wasm.wasm');
