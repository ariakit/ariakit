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
import { APP_PLUS_LINK_ID } from "#app/lib/app.ts";
import { ACCOUNT_PATH, newDocumentProps } from "#app/lib/paths.ts";

export interface AppPlusLinkProps {
  current: boolean;
}

/**
 * The header link to the account. It looks the same for everyone, since the
 * pages are static files that do not know who is signed in. The top ruler shows
 * it while it's current. See rulers.css.
 */
export function AppPlusLink({ current }: AppPlusLinkProps) {
  return (
    <Button
      id={APP_PLUS_LINK_ID}
      // The surface of the other links of the header.
      $selectedPush
      render={
        <a
          href={ACCOUNT_PATH}
          aria-current={current ? "page" : undefined}
          {...newDocumentProps}
        />
      }
    >
      Plus
    </Button>
  );
}
