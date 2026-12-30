/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// https://astro.build/config
export default defineConfig({
  site: "https://admin.ariakit.com",
  output: "server",
  // The dashboard has no images and no sessions, so the adapter adds no Images
  // or KV binding, which a deploy would create.
  adapter: cloudflare({ imageService: "passthrough" }),
  session: false,
  devToolbar: { enabled: false },
  integrations: [react()],
  // The dashboard renders no Markdown, and Astro warns that the default
  // highlighter does not suit a security policy.
  markdown: { syntaxHighlight: false },
  security: {
    // Astro sends this policy in a header of each page, with the hashes of its
    // inline scripts and styles, such as the loader of the hydrated views.
    // src/headers.ts adds a second policy to each response.
    csp: {
      directives: ["default-src 'none'"],
      scriptDirective: { resources: ["'self'"] },
      // The style recipes set custom properties in style attributes, which
      // hashes cannot allow.
      styleDirective: {
        resources: [
          "'self'",
          { resource: "'unsafe-inline'", kind: "attribute" },
        ],
      },
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
