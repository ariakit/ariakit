/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { cx } from "clava";
import { useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { getLightness, paint } from "#app/components/drawing/color.ts";
import { Range } from "#app/components/drawing/controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
} from "#app/components/drawing/drawing.react.tsx";
import { useMeasure } from "#app/components/drawing/measure.ts";
import { Scale } from "#app/components/drawing/scale.react.tsx";
import { Stage } from "#app/components/drawing/stage.react.tsx";

/** The middle grays, which the utilities move a layer out of. */
const GAP = { from: 55, to: 73 };

const surfaces = [
  { name: "Raised", className: "ak-layer-lighten-6" },
  { name: "Recessed", className: "ak-layer-darken-6" },
  { name: "Different", className: "ak-layer-6" },
];

interface PageStyle extends CSSProperties {
  "--figure-page": string;
}

export default function LayerLightness() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(94);
  const colors = useMeasure(stageRef, (stage) => {
    const page = stage.querySelector("[data-page]");
    if (!page) return null;
    const surfaces = stage.querySelectorAll("[data-surface]");
    return [page, ...surfaces].map((element) => {
      return getComputedStyle(element).backgroundColor;
    });
  });
  const [measured, ...lightness] = useMemo(
    () => (colors ?? []).map((color) => getLightness(paint(color))),
    [colors],
  );
  const style: PageStyle = { "--figure-page": `oklch(${page / 100} 0 0)` };
  return (
    <Drawing label="The lightness of three surfaces on a page">
      <DrawingBox className="forced-color-adjust-none">
        <Stage ref={stageRef}>
          <div
            data-page
            // The surfaces are what this drawing explains, so they keep their
            // colors for a person who asks for more contrast.
            className="ak-layer ak-layer-color-(--figure-page) [--contrast:0] grid grid-cols-3 gap-3 p-4 sm:gap-6 sm:p-8"
            style={style}
          >
            {surfaces.map(({ name, className }) => (
              <div
                key={name}
                data-surface
                className={cx(
                  "ak-layer ak-frame ak-frame-xl/4 grid h-20 min-w-0 place-items-center text-sm font-medium max-sm:px-1",
                  className,
                )}
              >
                {name}
              </div>
            ))}
          </div>
        </Stage>
        <div className="border-t border-(--ak-edge) px-7 pt-2 pb-4 sm:px-8">
          <Scale
            label="Lightness"
            min={0}
            max={100}
            ticks={[
              { value: 0, label: "black" },
              { value: (GAP.from + GAP.to) / 2, label: "no layers" },
              { value: 100, label: "white" },
            ]}
            gap={GAP}
            guide={{
              value: measured ?? null,
              label: `page ${Math.round(measured ?? 0)}`,
            }}
            rows={surfaces.map(({ className }, index) => ({
              name: className,
              value: lightness[index] ?? null,
              from: measured,
            }))}
          />
        </div>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Lightness of the page"
          min={0}
          max={100}
          value={page}
          onChange={setPage}
        />
      </DrawingControls>
    </Drawing>
  );
}
