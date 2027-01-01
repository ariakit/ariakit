/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import type { ReactNode } from "react";

/**
 * A small window with a page and a `SpecimenDialog`. Its height doesn't follow
 * the dialog, so nothing moves when a person closes it, and it has room for the
 * dialog on a phone with text of up to 24px.
 */
export function SpecimenWindow({ children }: { children: ReactNode }) {
  return (
    <div className="@container/window w-full max-w-80">
      <Frame
        $lighten
        $border
        $rounded="xl"
        $p={4}
        // The containment keeps a fixed dialog in the window.
        className="relative h-48 contain-content text-sm shadow-sm @max-[17rem]/window:h-64"
      >
        {/* The dialog reads its height from this box, which covers the padding
            of the frame, as the dialog does. */}
        <div className="absolute inset-0 @container-size">{children}</div>
      </Frame>
    </div>
  );
}
