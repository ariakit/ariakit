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
import { useState } from "react";
import { ContrastDrawing } from "#app/components/drawing/contrast.react.tsx";
import { Range } from "#app/components/drawing/controls.react.tsx";

// Full class names, so Tailwind finds them in the source.
const inks = [
  "ak-ink-0",
  "ak-ink-10",
  "ak-ink-20",
  "ak-ink-30",
  "ak-ink-40",
  "ak-ink-50",
  "ak-ink-60",
  "ak-ink-70",
  "ak-ink-80",
  "ak-ink-90",
  "ak-ink-100",
];

export default function InkContrast() {
  const [step, setStep] = useState(4);
  const ink = inks[step] ?? "ak-ink-100";
  const opacity = step * 10;
  return (
    <ContrastDrawing
      label="The contrast of quiet text on a page"
      kind="text"
      defaultPage={99}
      samples={[
        {
          name: `opacity ${opacity}%`,
          tone: "quiet",
          children: (
            <span
              data-sample
              className="text-lg"
              style={{
                color: `color-mix(in oklab, var(--ak-text) ${opacity}%, transparent)`,
              }}
            >
              Edited two minutes ago
            </span>
          ),
        },
        {
          name: ink,
          children: (
            <span data-sample className={cx("text-lg", ink)}>
              Edited two minutes ago
            </span>
          ),
        },
      ]}
    >
      <Range
        label="Strength of the text"
        min={0}
        max={inks.length - 1}
        value={step}
        format={(value) => String(value * 10)}
        onChange={setStep}
      />
    </ContrastDrawing>
  );
}
