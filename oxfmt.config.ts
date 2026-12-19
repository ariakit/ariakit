import { defineConfig } from "oxfmt";

export default defineConfig({
  printWidth: 80,
  jsdoc: false,
  sortImports: { newlinesBetween: false },
  ignorePatterns: [
    "*.css",
    "packages/ariakit-*/package.json",
    // Drizzle writes these files again with each migration.
    "app/migrations/meta",
  ],
});
