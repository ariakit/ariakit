/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  CheckboxField,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  RadioField,
  RadioGroup,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import type { ReactNode } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const sizes = ["Small", "Medium", "Large"];

function Card({ children }: { children: ReactNode }) {
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      className="w-60 max-w-full text-sm shadow-sm"
    >
      {children}
    </Frame>
  );
}

function SizeRadios() {
  return (
    <RadioGroup label="Size of your shirt" defaultValue="Small">
      <RadioList>
        {sizes.map((size) => (
          <RadioField key={size} value={size}>
            {size}
          </RadioField>
        ))}
      </RadioList>
    </RadioGroup>
  );
}

function SizeCheckboxes() {
  return (
    <CheckboxGroup label="Size of your shirt">
      <CheckboxList>
        {sizes.map((size) => (
          <CheckboxField key={size} defaultChecked={size !== "Medium"}>
            {size}
          </CheckboxField>
        ))}
      </CheckboxList>
    </CheckboxGroup>
  );
}

export default function RadioChoiceDetail() {
  return (
    <DoDontDrawing
      label="Radio buttons for one size, and checkboxes for the same question"
      do={{
        text: "Use radio buttons for one answer. A new pick replaces the last one.",
        children: (
          <Card>
            <SizeRadios />
          </Card>
        ),
      }}
      dont={{
        text: "Use checkboxes for one answer. People can check two sizes for one shirt.",
        children: (
          <Card>
            <SizeCheckboxes />
          </Card>
        ),
      }}
    />
  );
}
