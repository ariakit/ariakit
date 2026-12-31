import solid from "@solidjs/vite-plugin";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// Keep the two JSX transforms separate, but compare them in one browser.
export default defineConfig({
  plugins: [
    solid({
      include: /ariakit-solid-.*\.tsx$/,
      exclude: /\.react\.tsx$/,
      dev: false,
    }),
    react({ include: [/ariakit-react-/, /\.react\.tsx$/] }),
  ],
  resolve: { dedupe: ["react", "react-dom"] },
  // High-resolution timers keep sub-millisecond cleanup samples measurable.
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
  test: {
    reporters: ["verbose"],
    include: [],
    watch: false,
    testTimeout: 60_000,
    benchmark: {
      include: [
        "packages/ariakit-solid-components/benchmark/browser/*.bench.ts",
      ],
    },
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright({ launchOptions: { channel: "chromium" } }),
      instances: [{ browser: "chromium" }],
    },
  },
});
