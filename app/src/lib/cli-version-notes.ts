/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Item } from "ariakit/protocol";

/** The examples that `ariakit add` refuses with this sentence. */
export const readOnlyExamples: Record<string, string> = {
  "code-block/files-loaded-on-tab-change":
    "This example needs a JSON file for each code file, and only the build of our site writes them. Read it with docs, and write the files in the build of your app.",
  "tabs/nextjs":
    "This example is a folder of Next.js pages. Read it with docs, and write the pages in the app folder of your project.",
};

/**
 * What a person has to do after `ariakit add` for an example that gets its
 * props from `index.server.ts`. The CLI gives the file this name in a project
 * too.
 */
export const serverFileNote: Item["note"] = {
  any: "Call load() of index.server.ts on the server, and pass its result to the example as props.",
  // Highlighting reads the time, so without the line, a build of a new Next.js
  // project fails. It has Cache Components on.
  next: 'Call load() of index.server.ts in an async function with "use cache", and pass its result to the example as props.',
};
