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
import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import { CodeLines } from "#app/components/drawing/code.react.tsx";
import type { CodeLine } from "#app/components/drawing/code.react.tsx";
import { Choice, Range } from "#app/components/drawing/controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
} from "#app/components/drawing/drawing.react.tsx";
import {
  Corner,
  Lines,
  Span,
  Tag,
} from "#app/components/drawing/marks.react.tsx";
import {
  getBox,
  getRadius,
  px,
  round,
  useMeasure,
  useWidth,
} from "#app/components/drawing/measure.ts";
import { Stage } from "#app/components/drawing/stage.react.tsx";

type Inner = "same" | "none";

/** The radius of `ak-frame-2xl`. */
const RADIUS = 16;
// Without a padding, the inner frame would cover the outer one.
const MIN_PADDING = 2;
const MAX_PADDING = 40;
const MAX_SCALE = 4;
// The room for the values, left of the corner and above it.
const START = 48;
const TOP = 48;
const HEIGHT = TOP + (MAX_PADDING + RADIUS) * MAX_SCALE + 24;

interface FrameStyle extends CSSProperties {
  "--figure-padding": string;
}

function getText(inner: Inner, padding: number, radius: number) {
  if (padding <= RADIUS / 2) {
    return `${RADIUS} − ${padding} = ${round(radius)}px. The two corners share one center, so the space between them has the same width all the way around.`;
  }
  if (inner === "none") {
    if (radius > 0) {
      return `${RADIUS} − ${padding} = ${round(radius)}px. The inner frame has no radius of its own, so it only takes what is left of the outer one.`;
    }
    return "The padding is as large as the outer radius, so nothing is left for the inner corner, and it’s square.";
  }
  if (padding < RADIUS * 2) {
    return `At this distance, the two corners no longer look like a pair. The inner one is at ${round(radius)}px, on its way back to its own ${RADIUS}px.`;
  }
  return `Twice the outer radius away, the inner frame is on its own, and it has the ${RADIUS}px that it asked for.`;
}

export default function ConcentricRadius() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [padding, setPadding] = useState(8);
  const [inner, setInner] = useState<Inner>("same");
  const width = useWidth(stageRef, 478);
  const scale = Math.min(
    MAX_SCALE,
    (width - START - 24) / (MAX_PADDING + RADIUS),
  );
  const drawing = useMeasure(stageRef, (stage) => {
    const outer = stage.querySelector("[data-outer]");
    const inner = stage.querySelector("[data-inner]");
    if (!outer || !inner) return null;
    return {
      outer: { box: getBox(outer, stage), radius: getRadius(outer) },
      inner: { box: getBox(inner, stage), radius: getRadius(inner) },
    };
  });
  const innerRadius = drawing?.inner.radius ?? RADIUS - padding;
  const spanAt = width - 72;
  const overlay = drawing && (
    <>
      <Lines>
        <Corner
          box={drawing.outer.box}
          radius={drawing.outer.radius * scale}
          side="top"
          circle
        />
        <Corner
          box={drawing.inner.box}
          radius={drawing.inner.radius * scale}
          side="left"
          tone="space"
          circle
        />
        <Span
          vertical
          tone="quiet"
          from={drawing.outer.box.top}
          to={drawing.inner.box.top}
          at={spanAt}
        />
      </Lines>
      <Tag
        x={drawing.outer.box.left + drawing.outer.radius * scale}
        y={TOP - 16}
        tone="guide"
      >
        {round(drawing.outer.radius)}px
      </Tag>
      <Tag
        x={drawing.inner.box.left + drawing.inner.radius * scale * 2 + 8}
        y={drawing.inner.box.top + drawing.inner.radius * scale}
        anchor="start"
      >
        {round(drawing.inner.radius)}px
      </Tag>
      <Tag
        x={spanAt + 8}
        y={(drawing.outer.box.top + drawing.inner.box.top) / 2}
        tone="quiet"
        anchor="start"
      >
        {padding}px
      </Tag>
    </>
  );
  const style: FrameStyle = {
    left: START,
    top: TOP,
    // The other corners are out of the stage at each width.
    width: 240,
    height: 120,
    transform: `scale(${scale})`,
    "--figure-padding": `${padding}px`,
  };
  const lines: CodeLine[] = [
    {
      code: `<div class="ak-frame ak-frame-2xl/${padding / 4}">`,
      tone: "guide",
    },
    {
      code: `<div class="ak-frame${inner === "same" ? " ak-frame-2xl/4" : ""}">`,
      tone: "space",
      depth: 1,
    },
    { code: "</div>", depth: 1 },
    { code: "</div>" },
  ];
  return (
    <Drawing label="The corners of two nested frames, enlarged">
      <DrawingBox
        className="forced-color-adjust-none"
        aside={
          <>
            <CodeLines lines={lines} />
            {/* The text changes its length, so where it's above the stage, it
            keeps the room of the longest one. */}
            <p className="ak-ink-80 px-4 pb-1 text-sm max-xl:min-h-[4lh]">
              {getText(inner, padding, innerRadius)}
            </p>
          </>
        }
      >
        <Stage ref={stageRef} overlay={overlay}>
          <div
            // The frames have no edge, so they keep their colors for a person
            // who asks for more contrast. The text names the radii of Tailwind,
            // so they stay when the Theme panel changes the ones of the site.
            // The frames are absolute, so where the page fits its content, only
            // this width makes room for them.
            className="ak-layer ak-layer-canvas [--contrast:0] [--radius:4px] relative w-4xl max-w-full overflow-clip"
            style={{ height: HEIGHT }}
          >
            <div
              data-outer
              className="ak-layer ak-layer-8 ak-frame ak-frame-2xl ak-frame-p-(--figure-padding) absolute grid origin-top-left"
              style={style}
            >
              <div
                data-inner
                className={cx(
                  "ak-layer ak-layer-canvas ak-frame",
                  inner === "same" && "ak-frame-2xl/4",
                )}
              />
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          <Range
            label="Padding of the outer frame"
            min={MIN_PADDING}
            max={MAX_PADDING}
            step={2}
            value={padding}
            stops={[RADIUS / 2, RADIUS * 2]}
            format={px}
            onChange={setPadding}
          />
          <Choice
            label="Radius of the inner frame"
            value={inner}
            options={[
              { value: "same", label: "Own radius" },
              { value: "none", label: "No radius" },
            ]}
            onChange={setInner}
          />
        </div>
      </DrawingControls>
    </Drawing>
  );
}
