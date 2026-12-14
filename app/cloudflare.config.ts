/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { bindings, defineConfig } from "cf/config";
import type { WorkerConfig } from "cf/config";

const sharedWorkerConfig = {
  compatibilityDate: "2026-03-27",
  compatibilityFlags: ["nodejs_compat"],
  entrypoint: "./src/worker.ts",
  placement: { mode: "smart" },
  observability: { enabled: true },
} satisfies Partial<WorkerConfig>;

// The mode is the Vite mode: `astro build --mode preview` selects the preview
// Worker, and `astro dev` (development) and `astro build` (production) select
// the production Worker.
export default defineConfig(({ mode }) => {
  if (mode === "preview") {
    return {
      worker: {
        ...sharedWorkerConfig,
        name: "ariakit-preview",
        previewUrls: true,
        env: {
          SESSION: bindings.kv({ id: "77a040b4f42e4f2f984fb81b9d7866af" }),
          ASSETS: bindings.assets(),
        },
      },
    };
  }
  return {
    worker: {
      ...sharedWorkerConfig,
      name: "ariakit",
      previewUrls: false,
      env: {
        SESSION: bindings.kv({ id: "0f9b6f7e893f4404919acd893a220ac4" }),
        PLUS: bindings.kv({ id: "805a2deebf034516b9fdaa776ebaf83e" }),
        EVENTS: bindings.kv({ id: "2693472753774223ab25c58880991173" }),
        ADMIN: bindings.kv({ id: "added36c1d7349b887e9d0caab35dd6c" }),
        ASSETS: bindings.assets(),
      },
    },
  };
});
