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

testDoDontFit("/react/recipes/callout/", {
  "A page with one callout": {
    do: "Keep the callout for the real risk.",
    dont: "Put every note in a callout.",
  },
});
