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
import {
  Pattern,
  PatternHalo,
} from "#app/plus/ui/components/pattern.ariakit.react.tsx";
import { DoDontDrawing } from "../do-dont.react.tsx";

interface InvitationProps {
  halo?: boolean;
}

function Invitation({ halo }: InvitationProps) {
  const title = {
    className: "text-xl font-medium",
    children: "Night market",
  };
  const text = {
    className: "text-sm text-balance",
    children: "Friday, 6 to 11 pm, by the old harbor",
  };
  return (
    <Pattern
      $kind="grid"
      $size="12px"
      $opacity={45}
      render={<Frame $lighten $border $rounded="xl" $p={6} />}
      className="grid w-72 max-w-full justify-items-center gap-3 py-10 text-center shadow-sm"
    >
      {halo ? <PatternHalo {...title} render={<p />} /> : <p {...title} />}
      {halo ? <PatternHalo {...text} render={<p />} /> : <p {...text} />}
    </Pattern>
  );
}

export default function PatternHaloDetail() {
  return (
    <DoDontDrawing
      label="Text on a clear patch of a grid, and text that the lines cross"
      do={{
        text: "Clear a patch behind the text. The letters stay easy to read.",
        children: <Invitation halo />,
      }}
      dont={{
        text: "Let the lines cross the letters. They make the text hard to read.",
        children: <Invitation />,
      }}
    />
  );
}
