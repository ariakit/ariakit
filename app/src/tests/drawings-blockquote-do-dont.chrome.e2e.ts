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

testDoDontFit("/react/recipes/blockquote/", {
  "A quote with the name below it": {
    do: "Put the name after the quote.",
    dont: "Put the name in the quote.",
  },
});
