/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test, vi } from "vitest";

// Each page loads its view first. When two views import each other, the one
// that loads second can read a value of the first before it exists, and the
// page fails to load.
const views = import.meta.glob("../src/views/*.react.tsx");

test.each(Object.keys(views))(
  "%s loads before any other view",
  async (path) => {
    vi.resetModules();
    const load = views[path];
    if (!load) throw new Error(`No view at ${path}`);
    await expect(load()).resolves.toBeDefined();
  },
  // The first view also transforms the modules that all views share, which
  // took more than 5 seconds in CI.
  30_000,
);
