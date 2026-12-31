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
import { useState } from "react";
import type { ReactNode } from "react";
import { ContrastDrawing } from "../contrast.react.tsx";
import type { Tone } from "../marks.react.tsx";

interface ToggleButtonProps extends Pick<
  ButtonProps,
  "$selectedInvert" | "$selectedLayer" | "$selectedOffset"
> {
  children?: ReactNode;
}

interface Toggle {
  label: string;
  /** The code of the props. */
  name: string;
  tone: Tone;
  props: ToggleButtonProps;
}

const toggles: Toggle[] = [
  {
    label: "Shuffle",
    name: "$selectedInvert",
    tone: "guide",
    props: { $selectedInvert: true },
  },
  {
    label: "Like",
    name: "$selectedLayer=“danger”",
    tone: "space",
    props: { $selectedLayer: "danger" },
  },
  {
    label: "Sidebar",
    name: "$selectedOffset={2}",
    tone: "quiet",
    props: { $selectedOffset: 2 },
  },
];

function ToggleButton(props: ToggleButtonProps) {
  const [pressed, setPressed] = useState(true);
  return (
    <Button
      data-sample
      aria-pressed={pressed}
      onClick={() => setPressed(!pressed)}
      {...props}
    />
  );
}

export default function PressedDetail() {
  return (
    <ContrastDrawing
      label="The contrast of pressed buttons with the page"
      kind="surface"
      defaultPage={97}
      samples={toggles.map(({ label, name, tone, props }) => ({
        name,
        tone,
        children: <ToggleButton {...props}>{label}</ToggleButton>,
      }))}
    />
  );
}
