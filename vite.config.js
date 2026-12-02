import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { port: 5178, strictPort: true },
  test: { environment: 'node', include: ['tests/**/*.test.js'], passWithNoTests: true },
});
