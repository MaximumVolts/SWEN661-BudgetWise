// After the test framework loads, for every web test file: DOM matchers (toBeInTheDocument…), a
// clean page between tests, and the window back at desktop size with a mouse.
import '@testing-library/jest-dom';
import { resetBrowser } from './browser';

jest.setTimeout(30000);

// The shared test harness (__tests__/support/sandbox.ts) takes its in-memory fakes from
// src/repositories, whose files also hold the phone's native implementations. The web app never
// loads those (its build fails if it would), so for the harness they're empty stand-ins.
jest.mock('react-native', () => ({ Platform: { OS: 'web', select: (o: Record<string, unknown>) => o.web ?? o.default } }));
jest.mock('expo-notifications', () => ({}));
jest.mock('expo-secure-store', () => ({}));
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-print', () => ({}));
jest.mock('expo-sharing', () => ({}));

afterEach(() => {
  resetBrowser();
});
