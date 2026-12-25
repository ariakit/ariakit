import { defineConfig } from "oxfmt";

export default defineConfig({
  printWidth: 80,
  jsdoc: false,
  sortImports: { newlinesBetween: false },
  ignorePatterns: [
    "*.css",
    "packages/ariakit/package.json",
    "packages/ariakit-*/package.json",
    // These projects stay as their official templates write them.
    "packages/ariakit/fixtures/projects",
    // Drizzle writes these files again with each migration.
    "app/migrations/meta",
  ],
});
