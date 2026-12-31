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
import { Choice } from "#app/components/drawing/controls.react.tsx";

type Color = "brand" | "warning" | "danger";

// Full class names, so Tailwind finds them in the source.
const colors: Record<Color, { label: string; fixed: string; text: string }> = {
  brand: { label: "Brand", fixed: "text-brand", text: "ak-text-brand" },
  warning: { label: "Warning", fixed: "text-warning", text: "ak-text-warning" },
  danger: { label: "Danger", fixed: "text-danger", text: "ak-text-danger" },
};

export default function TextContrast() {
  const [color, setColor] = useState<Color>("brand");
  const { fixed, text } = colors[color];
  return (
    <ContrastDrawing
      label="The contrast of colored text on a page"
      kind="text"
      defaultPage={99}
      samples={[
        {
          name: fixed,
          tone: "quiet",
          children: (
            <span data-sample className={cx("text-xl font-medium", fixed)}>
              Fixed color
            </span>
          ),
        },
        {
          name: `ak-text ${text}`,
          children: (
            <span
              data-sample
              className={cx("ak-text text-xl font-medium", text)}
            >
              Color that adapts
            </span>
          ),
        },
      ]}
    >
      <Choice
        label="Color of the text"
        value={color}
        options={(["brand", "warning", "danger"] as const).map((value) => ({
          value,
          label: colors[value].label,
        }))}
        onChange={setColor}
      />
    </ContrastDrawing>
  );
}
