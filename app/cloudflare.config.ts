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

export default defineConfig((context) => {
  const shared = {
    entrypoint: "./src/worker.ts",
    compatibilityDate: "2026-03-27",
    compatibilityFlags: ["nodejs_compat"],
    placement: {
      mode: "smart" as const,
    },
    observability: {
      enabled: true,
    },
  };

  if (context.mode === "preview") {
    return {
      worker: {
        ...shared,
        name: "ariakit-preview",
        previewUrls: true,
        env: {
          ASSETS: bindings.assets(),
          SESSION: bindings.kv({ id: "77a040b4f42e4f2f984fb81b9d7866af" }),
        },
      },
    };
  }

  return {
    worker: {
      ...shared,
      name: "ariakit",
      previewUrls: false,
      env: {
        ASSETS: bindings.assets(),
        SESSION: bindings.kv({ id: "0f9b6f7e893f4404919acd893a220ac4" }),
        PLUS: bindings.kv({ id: "805a2deebf034516b9fdaa776ebaf83e" }),
        EVENTS: bindings.kv({ id: "2693472753774223ab25c58880991173" }),
        ADMIN: bindings.kv({ id: "added36c1d7349b887e9d0caab35dd6c" }),
      },
    },
  };
});
