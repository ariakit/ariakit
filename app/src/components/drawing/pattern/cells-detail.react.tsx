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
import {
  Pattern,
  PatternCell,
  PatternRow,
} from "#app/plus/ui/components/pattern.ariakit.react.tsx";
import { DoDontDrawing } from "../do-dont.react.tsx";

const patternProps = {
  $kind: "grid",
  $size: "24px",
  $opacity: 45,
  $fade: "edges",
} as const;

function Workshop() {
  return (
    // Five squares high with the room that a browser without calc-size() adds,
    // so the cell fits the grid there too.
    <div className="grid min-h-[107px] content-center justify-items-center gap-3 py-1 text-center text-sm">
      <div>
        <p className="text-base font-medium">Clay workshop</p>
        <p className="ak-ink-70">Four evenings in May</p>
      </div>
      <Button $layer="brand">Save a seat</Button>
    </div>
  );
}

export default function PatternCellsDetail() {
  return (
    <DoDontDrawing
      label="A block that fits the squares of a grid, and one that cuts them"
      do={{
        text: "Fit the block to whole squares. The lines run around it.",
        children: (
          <Pattern {...patternProps} cells className="w-full py-[48px]">
            <PatternRow>
              <PatternCell $columns={8}>
                <Workshop />
              </PatternCell>
            </PatternRow>
          </Pattern>
        ),
      }}
      dont={{
        text: "Put the block anywhere on the grid. Its edges cut through the squares.",
        children: (
          <Pattern
            {...patternProps}
            $center
            className="w-full pt-[60px] pb-[36px]"
          >
            {/* As large as the cell, but half a square away from the lines. A
                square is in the center of the pattern, and the padding moves
                the block down. */}
            <div className="ak-layer mx-auto grid min-h-[119px] w-[191px] content-center px-4">
              <Workshop />
            </div>
          </Pattern>
        ),
      }}
    />
  );
}
