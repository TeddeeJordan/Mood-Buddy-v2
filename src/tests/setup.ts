// Global Jest setup. Package mocks live in src/tests/__mocks__ (found via `roots: ['<rootDir>/src']`).
import 'react-native-gesture-handler/jestSetup';

// Public env for src/constants/env.ts (in the app it comes from .env / EAS). Tests that check the
// missing/invalid cases override or delete it.
process.env.EXPO_PUBLIC_ZENQUOTES_URL = 'https://zenquotes.io/api/random';

// Reanimated 4 needs Worklets; neither can initialise its native side under Jest, so use the
// mocks both packages ship. (The drawer uses Reanimated.)
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
