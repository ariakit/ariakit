/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { minify } from "vite";
import type { Plugin } from "vite";
import { isPlusFile } from "./plus-folder.ts";

/**
 * Minifies the files of the server with private code, as the ones of the
 * browser are. Everybody can download the build of a pull request from CI, and
 * the server code would otherwise keep the names and the comments of the
 * source.
 */
export function minifyPlusPlugin(): Plugin {
  return {
    name: "ariakit-minify-plus",
    apply: "build",
    enforce: "post",
    applyToEnvironment: ({ config }) => config.consumer === "server",
    async renderChunk(code, { fileName, moduleIds }) {
      if (!moduleIds.some(isPlusFile)) return;
      const result = await minify(fileName, code, { module: true });
      const [error] = result.errors;
      if (error) throw new Error(`Cannot minify ${fileName}: ${error.message}`);
      // A map would have the names of the source.
      return { code: result.code, map: null };
    },
  };
}
