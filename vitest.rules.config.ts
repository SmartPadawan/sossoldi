import { defineConfig } from 'vitest/config'

// Security rules tests: they need the Firestore and Storage emulators.
// Run with `npm run test:rules` (wraps them in `firebase emulators:exec`).
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
  },
})
