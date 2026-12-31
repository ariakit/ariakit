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
import type { CSSProperties } from "react";
import { CodeLines } from "#app/components/drawing/code.react.tsx";
import { getContrast, paint } from "#app/components/drawing/color.ts";
import { Range } from "#app/components/drawing/controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
} from "#app/components/drawing/drawing.react.tsx";
import { useMeasure } from "#app/components/drawing/measure.ts";
import { Stage } from "#app/components/drawing/stage.react.tsx";

interface ThemeStyle extends CSSProperties {
  "--color-canvas": string;
  "--color-primary": string;
  "--radius-card": string;
}

function getColors(element: Element | null) {
  if (!element) return null;
  const { color, backgroundColor } = getComputedStyle(element);
  return { color, backgroundColor };
}

export default function ThemeTokens() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState(96);
  const [hue, setHue] = useState(250);
  const [radius, setRadius] = useState(16);
  const colors = useMeasure(stageRef, (stage) => {
    const card = getColors(stage.querySelector("[data-card]"));
    const link = getColors(stage.querySelector("[data-link]"));
    const button = getColors(stage.querySelector("[data-button]"));
    if (!card || !link || !button) return null;
    return { card, link, button };
  });
  const contrast = useMemo(() => {
    if (!colors) return null;
    const { card, link, button } = colors;
    const surface = paint(card.backgroundColor);
    const fill = paint(button.backgroundColor);
    return {
      link: getContrast(paint(card.backgroundColor, link.color), surface),
      button: getContrast(fill, surface),
      label: getContrast(paint(button.backgroundColor, button.color), fill),
    };
  }, [colors]);
  const canvasColor = `oklch(${canvas}% 0.01 ${hue})`;
  const primaryColor = `oklch(60% 0.17 ${hue})`;
  const style: ThemeStyle = {
    "--color-canvas": canvasColor,
    "--color-primary": primaryColor,
    "--radius-card": `${radius}px`,
  };
  const values = [
    { name: "Link on the card", value: contrast?.link, limit: 4.5 },
    { name: "Label on the button", value: contrast?.label, limit: 4.5 },
    { name: "Button on the card", value: contrast?.button, limit: 3 },
  ];
  return (
    <Drawing label="A card that follows three tokens of the theme">
      <DrawingBox
        className="forced-color-adjust-none"
        aside={
          <>
            <CodeLines
              lines={[
                { code: "@theme {" },
                { code: `--color-canvas: ${canvasColor};`, depth: 1 },
                { code: `--color-primary: ${primaryColor};`, depth: 1 },
                { code: `--radius-card: ${radius}px;`, depth: 1 },
                { code: "}" },
              ]}
            />
            <dl
              aria-label="Contrast"
              className="grid gap-1.5 px-4 pb-1 text-sm leading-5"
            >
              {values.map(({ name, value, limit }) => (
                <div key={name} className="flex justify-between gap-3">
                  <dt className="ak-ink-80">{name}</dt>
                  <dd className="m-0 font-mono text-xs leading-5 tabular-nums">
                    {value == null ? "" : `${value.toFixed(1)}:1`}
                    <span className="ak-ink-60"> of {limit}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </>
        }
      >
        <Stage ref={stageRef}>
          <div
            className="ak-layer ak-layer-canvas grid h-72 place-items-center p-4"
            style={style}
          >
            <div
              data-card
              className="ak-layer ak-layer-lighten-6 ak-frame ak-frame-(--radius-card) ak-frame-p-4 ak-frame-bordering grid w-full max-w-80 gap-4 text-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-base font-medium">New project</span>
                <span className="ak-layer ak-layer-primary ak-layer-mix-15 ak-frame ak-frame-full/1 px-2.5 text-xs">
                  Beta
                </span>
              </div>
              <div className="ak-layer ak-layer-lighten-6 ak-frame ak-frame-(--radius-card) ak-frame-p-2 ak-frame-border ak-edge-contrast px-3">
                acme-docs
              </div>
              <div className="flex items-center justify-between gap-3">
                <span
                  data-link
                  className="ak-text ak-text-primary underline underline-offset-4"
                >
                  Learn more
                </span>
                <span
                  data-button
                  className="ak-layer ak-layer-primary ak-layer-contrast ak-frame ak-frame-(--radius-card) ak-frame-p-2 px-4 font-medium"
                >
                  Create
                </span>
              </div>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          <Range
            label="Lightness of the canvas"
            min={0}
            max={100}
            value={canvas}
            format={(value) => `${value}%`}
            onChange={setCanvas}
          />
          <Range
            label="Hue"
            min={0}
            max={360}
            step={5}
            value={hue}
            format={(value) => `${value}°`}
            onChange={setHue}
          />
          <Range
            label="Radius of a card"
            min={0}
            max={24}
            value={radius}
            format={(value) => `${value}px`}
            onChange={setRadius}
          />
        </div>
      </DrawingControls>
    </Drawing>
  );
}
