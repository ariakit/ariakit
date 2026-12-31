/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { getContrast, paint } from "./color.ts";
import { Range } from "./controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "./drawing.react.tsx";
import type { Tone } from "./marks.react.tsx";
import { useMeasure } from "./measure.ts";
import { Scale } from "./scale.react.tsx";
import { Stage } from "./stage.react.tsx";

const MAX_CONTRAST = 21;

/** The contrast that WCAG AA asks for. */
const limits = {
  text: { value: 4.5, label: "4.5 for text" },
  edge: { value: 3, label: "3 for controls" },
  surface: { value: 3, label: "3 for controls" },
};

export interface ContrastSample {
  name: string;
  tone?: Tone;
  /** Contains the element to measure, which has a `data-sample` attribute. */
  children: ReactNode;
}

export interface ContrastDrawingProps {
  label: string;
  /** What the drawing compares with the page. */
  kind: keyof typeof limits;
  samples: ContrastSample[];
  defaultPage: number;
  /** More controls, before the one for the page. */
  children?: ReactNode;
}

interface PageStyle extends CSSProperties {
  "--figure-page": string;
}

/** Compares the contrast of samples on a page whose lightness changes. */
export function ContrastDrawing({
  label,
  kind,
  samples,
  defaultPage,
  children,
}: ContrastDrawingProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(defaultPage);
  const colors = useMeasure(stageRef, (stage) => {
    const page = stage.querySelector("[data-page]");
    if (!page) return null;
    const { backgroundColor } = getComputedStyle(page);
    const samples = Array.from(
      stage.querySelectorAll("[data-sample]"),
      (sample) => {
        const style = getComputedStyle(sample);
        if (kind === "text") return [style.color];
        if (kind === "surface") return [style.backgroundColor];
        // The surface of an element goes on below its border.
        return [style.backgroundColor, style.borderTopColor];
      },
    );
    return { page: backgroundColor, samples };
  });
  const ratios = useMemo(() => {
    if (!colors) return [];
    const { page, samples } = colors;
    return samples.map((sample) => {
      return getContrast(paint(page, ...sample), paint(page));
    });
  }, [colors]);
  const style: PageStyle = { "--figure-page": `oklch(${page / 100} 0 0)` };
  return (
    <Drawing label={label}>
      <DrawingBox className="forced-color-adjust-none">
        <Stage ref={stageRef}>
          <div
            data-page
            className="ak-layer ak-layer-color-(--figure-page) grid items-center justify-items-center gap-6 p-6 sm:h-36 sm:auto-cols-[minmax(0,1fr)] sm:grid-flow-col"
            style={style}
          >
            {samples.map((sample) => (
              <div key={sample.name} className="contents">
                {sample.children}
              </div>
            ))}
          </div>
        </Stage>
        <div className="border-t border-(--ak-edge) px-6 pt-2 pb-4 sm:px-8">
          <Scale
            label="Contrast with the page"
            min={1}
            max={MAX_CONTRAST}
            // A ratio multiplies, so equal steps on the scale are equal
            // factors.
            position={(value) => Math.log(value) / Math.log(MAX_CONTRAST)}
            ticks={[
              { value: 1, label: "1" },
              { value: 3, label: "3" },
              { value: 7, label: "7" },
              { value: 21, label: "21" },
            ]}
            guide={limits[kind]}
            format={(value) => `${value.toFixed(1)}:1`}
            rows={samples.map(({ name, tone }, index) => ({
              name,
              tone,
              value: ratios[index] ?? null,
            }))}
          />
        </div>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          {children}
          <Range
            label="Lightness of the page"
            min={0}
            max={100}
            value={page}
            onChange={setPage}
          />
        </div>
      </DrawingControls>
    </Drawing>
  );
}
