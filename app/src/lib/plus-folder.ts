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

/**
 * The folder with the examples that need Ariakit Plus, from the `src` folder of
 * the app. It has only a `recipes` folder, because the component pages and the
 * Styles pages are free. It is a private repository, so a checkout without
 * access has it empty, and everything else works.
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
