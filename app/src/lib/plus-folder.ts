/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

/**
 * The folder with everything that needs Ariakit Plus, from the `src` folder of
 * the app. It has the folder `recipes`, the folder `sandbox`, the folder `ui`,
 * which is like the `src` folder of `@ariakit/ui`, and the folder `guides`,
 * which the MCP server gives to agents. The component pages and the Styles
 * pages are free. It is a private repository, so a checkout without access has
 * it empty, and everything else works.
 */
export const PLUS_DIR = "plus";

/**
 * Whether the checkout has the files of the Plus examples. In CI and in a
 * deploy, `ARIAKIT_PLUS` is `required`, so the site can never lose these
 * examples without an error.
 */
export function hasPlusExamples(srcDir: string) {
  // Each commit of the private repository has this file.
  if (existsSync(join(srcDir, PLUS_DIR, "license.md"))) return true;
  if (process.env.ARIAKIT_PLUS !== "required") return false;
  throw new Error(
    `app/src/${PLUS_DIR} is empty, and ARIAKIT_PLUS says that this build needs it`,
  );
}

/** Whether a file needs Ariakit Plus, because it is in the private folder. */
export function isPlusFile(path: string) {
  return /[\\/]app[\\/]src[\\/]plus[\\/]/.test(path);
}

const freeDirs =
  /[\\/](?:packages[\\/]ariakit-ui[\\/]src|app[\\/]src[\\/](?:recipes|docs)|nextjs[\\/]app)[\\/]/;

/**
 * Whether a file is in a folder whose files are free, or work for everybody.
 * The other files of the site are neither free nor private.
 */
export function isFreeFile(path: string) {
  return freeDirs.test(path);
}

/**
 * Whether a file is in a public sandbox. Nobody copies it, so it can use a
 * private part, as the site can. A sandbox for Next.js cannot, because only
 * Vite has the replacement for a checkout without the private folder.
 */
export function isSandboxFile(path: string) {
  return /[\\/]app[\\/]src[\\/]sandbox[\\/]/.test(path);
}

/** The CSS file that imports the style recipes with Ariakit Plus in order. */
export const PLUS_STYLES = `${PLUS_DIR}/ui/index.css`;

/**
 * Adds the style recipes with Ariakit Plus to the stylesheets of the site,
 * after the free ones, which never need them. An `@import` in `base.css` would
 * break a checkout without the private folder, and also Next.js and the linter,
 * which read that file without Vite. It must come before the Tailwind plugin.
 */
export function plusStylesPlugin(srcDir: string): Plugin {
  const hasStyles = existsSync(join(srcDir, PLUS_STYLES));
  return {
    name: "ariakit-plus-styles",
    enforce: "pre",
    transform: {
      filter: {
        id: /[\\/]app[\\/]src[\\/]styles[\\/](?:global|sandbox)\.css(?:\?|$)/,
      },
      handler(code) {
        if (!hasStyles) return;
        const base = '@import "./base.css";';
        if (!code.includes(base)) throw new Error(`There is no ${base}`);
        return code.replace(base, `${base}\n@import "../${PLUS_STYLES}";`);
      },
    },
  };
}
