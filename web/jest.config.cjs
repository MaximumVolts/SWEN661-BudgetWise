// Jest project for the web app (web/): a browser DOM (jsdom) with React Testing Library, compiled
// with the same Babel setup as the Expo tests (jest-expo's, for the web platform). Run with the
// rest of the suite by `npm test` (the root config lists both projects).
const path = require('path');
const { resolveBabelOptions } = require('jest-expo/src/resolveBabelOptions');

const ROOT = path.resolve(__dirname, '..');

module.exports = {
  displayName: 'web',
  rootDir: ROOT,
  testEnvironment: '<rootDir>/web/test/jsdomEnvironment.cjs',
  testMatch: ['<rootDir>/web/__tests__/**/*-test.[jt]s?(x)'],
  resolver: '<rootDir>/web/test/resolver.cjs',
  setupFiles: ['<rootDir>/web/test/environment.ts'],
  setupFilesAfterEnv: ['<rootDir>/web/test/setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.css$': '<rootDir>/web/test/styleStub.cjs',
  },
  transform: {
    '\\.[jt]sx?$': [
      'babel-jest',
      {
        ...resolveBabelOptions(ROOT),
        // No platform: the web app imports nothing from react-native (its build refuses it), so
        // Expo's preset needn't rewrite react-native imports to react-native-web.
        caller: { name: 'metro', bundler: 'jest' },
        plugins: [path.join(__dirname, 'test/babelViteToJest.cjs')],
      },
    ],
  },
  // Packages that ship only ES modules are compiled too.
  transformIgnorePatterns: ['/node_modules/(?!@noble/)'],
};
