/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { findImportCycle, mergeInlinedFiles } from "./source-inline.ts";

// No file of @ariakit/ui has these problems now, so the plugin output can't
// show the checks. The tests call the checks with made-up files.

test("refuses to merge files that declare the same top-level name", () => {
  const merge = () =>
    mergeInlinedFiles({
      fileName: "utils.ts",
      parts: [
        {
          id: "/packages/ariakit-ui/src/utils/tab-reorder.ts",
          content: "export function prefersReducedMotion() {}\n",
          imports: {},
        },
        {
          id: "/packages/ariakit-ui/src/react-utils/use-truncation.react.ts",
          content: "function prefersReducedMotion() {}\n",
          imports: {},
        },
      ],
      getFileName: () => "utils.ts",
    });
  expect(merge).toThrow("two top-level prefersReducedMotion names");
});

test("finds a loop of imports between shown files", () => {
  const edges = new Map([
    ["button.tsx", new Set(["control.ts"])],
    ["carousel.tsx", new Set(["button.tsx"])],
    ["control.ts", new Set(["carousel.tsx"])],
  ]);
  expect(findImportCycle(edges)).toEqual([
    "button.tsx",
    "control.ts",
    "carousel.tsx",
    "button.tsx",
  ]);
  edges.set("control.ts", new Set());
  expect(findImportCycle(edges)).toBeUndefined();
});
