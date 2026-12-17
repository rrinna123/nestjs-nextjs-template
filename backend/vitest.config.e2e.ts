import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Тесты делят одну базу, поэтому файлы идут по очереди.
    fileParallelism: false,
  },
});
