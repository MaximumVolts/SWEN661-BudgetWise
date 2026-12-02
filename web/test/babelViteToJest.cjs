// Babel plugin for the web tests: the two module features Vite handles that Jest's CommonJS
// runtime doesn't.
//  - `import.meta` becomes `globalThis.__PACE_IMPORT_META__`, which web/test/environment.ts fills
//    in as Vite would (import.meta.env.BASE_URL, PROD…); tests can change it before loading a module.
//  - `import(x)` (the router's lazy pages) becomes `Promise.resolve().then(() => require(x))`.
module.exports = ({ types: t, template }) => {
  const lazyRequire = template.expression('Promise.resolve().then(() => require(SOURCE))');
  return {
    name: 'pace-vite-to-jest',
    visitor: {
      MetaProperty(p) {
        if (p.node.meta.name !== 'import' || p.node.property.name !== 'meta') return;
        p.replaceWith(t.memberExpression(t.identifier('globalThis'), t.identifier('__PACE_IMPORT_META__')));
      },
      CallExpression(p) {
        if (p.node.callee.type !== 'Import') return;
        p.replaceWith(lazyRequire({ SOURCE: p.node.arguments[0] }));
      },
    },
  };
};
