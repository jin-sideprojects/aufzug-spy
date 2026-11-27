import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: { port: 5178, strictPort: true },
  test: { environment: 'node', include: ['tests/**/*.test.js'], passWithNoTests: true },
});
