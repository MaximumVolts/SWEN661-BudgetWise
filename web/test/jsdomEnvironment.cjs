// Jest's jsdom environment, plus the standard web APIs that Node has and jsdom 20 lacks: the Fetch
// API (React Router's data router builds a Request for every navigation), streams, structuredClone
// and the text encoders. AbortController comes from Node too, so a Request accepts its signal.
const { TestEnvironment } = require('jest-environment-jsdom');

const FROM_NODE = [
  'fetch',
  'Request',
  'Response',
  'Headers',
  'AbortController',
  'AbortSignal',
  'ReadableStream',
  'WritableStream',
  'TransformStream',
  'TextEncoder',
  'TextDecoder',
  'structuredClone',
  'BroadcastChannel',
];

class PaceJsdomEnvironment extends TestEnvironment {
  constructor(config, context) {
    super(config, context);
    for (const name of FROM_NODE) this.global[name] = globalThis[name];
  }
}

module.exports = PaceJsdomEnvironment;
