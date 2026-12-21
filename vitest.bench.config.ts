import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    watch: false,
    tags: [{ name: "@ci" }],
    benchmark: {
      include: ["packages/*/benchmark/*.bench.ts"],
    },
  },
});
