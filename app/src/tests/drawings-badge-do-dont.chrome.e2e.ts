/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";

testDoDontFit("/react/recipes/badge/", {
  "Invoices with a color only on the overdue one": {
    do: "Color only the status that needs attention.",
    dont: "Give each status a color.",
  },
  "Articles with square, gray tags": {
    do: "Keep the tags square and gray.",
    dont: "Give tags the look of a status.",
  },
});
