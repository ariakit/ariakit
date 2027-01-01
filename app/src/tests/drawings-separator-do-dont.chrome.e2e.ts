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

testDoDontFit("/react/components/separator/", {
  "A ticket with space between its groups": {
    do: "Put space between the groups.",
    dont: "Put a line between all the rows.",
  },
});
