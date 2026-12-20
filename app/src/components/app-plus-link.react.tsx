/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";

export interface AppPlusLinkProps {
  current: boolean;
}

/**
 * The header link to the account. It looks the same for everyone, since the
 * pages are static files that do not know who is signed in.
 */
export function AppPlusLink({ current }: AppPlusLinkProps) {
  return (
    <Button
      bar
      render={<a href="/plus/" aria-current={current ? "page" : undefined} />}
    >
      Plus
    </Button>
  );
}
