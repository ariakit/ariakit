/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { highlight } from "@ariakit/ui/utils/highlight.server";

const install = "npm install @ariakit/react";

const provider = `<DisclosureProvider>
  <Disclosure>Show details</Disclosure>
  <DisclosureContent>…</DisclosureContent>
</DisclosureProvider>`;

export function load() {
  return {
    install: highlight(install, "bash"),
    provider: highlight(provider, "tsx"),
  };
}
