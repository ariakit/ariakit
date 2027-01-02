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
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { DoDontDrawing } from "../do-dont.react.tsx";

type ButtonLook = Pick<ButtonProps, "$layer" | "$border">;

interface DraftProps {
  preview?: ButtonLook;
  discard?: ButtonLook;
}

function Draft({ preview, discard }: DraftProps) {
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      $gap="auto"
      className="grid max-w-full text-sm shadow-sm"
    >
      <div>
        <p className="text-base font-medium">Summer menu</p>
        <p className="ak-ink-70">Saved 2 minutes ago</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button $layer="brand">Publish</Button>
        <Button {...preview}>Preview</Button>
        <Button {...discard}>Discard</Button>
      </div>
    </Frame>
  );
}

export default function ButtonEmphasisDetail() {
  return (
    <DoDontDrawing
      label="A card with one filled button, and one with three"
      do={{
        text: "Give the color to one action. People see at once what comes next.",
        children: <Draft preview={{ $border: true }} />,
      }}
      dont={{
        text: "Fill every button. All of them ask for attention, so none gets it.",
        children: (
          <Draft preview={{ $layer: "brand" }} discard={{ $layer: "brand" }} />
        ),
      }}
    />
  );
}
