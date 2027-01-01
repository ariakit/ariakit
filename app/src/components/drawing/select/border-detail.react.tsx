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
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const intervals = ["Every day", "Every 2 days", "Every week"];

interface PlantProps {
  border?: boolean;
}

function Plant({ border }: PlantProps) {
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      $gap="auto"
      className="grid w-64 max-w-full text-sm shadow-sm"
    >
      <div>
        <p className="text-base font-medium">Water the tomatoes</p>
        <p className="ak-ink-70">Behind the greenhouse</p>
      </div>
      <ComboboxProvider defaultSelectedValue="Every 2 days">
        <ComboboxSelect aria-label="Repeat" $border={border} />
        <ComboboxPopover aria-label="Repeat" className="text-sm">
          {intervals.map((interval) => (
            <ComboboxItem key={interval} value={interval} checkmark="after" />
          ))}
        </ComboboxPopover>
      </ComboboxProvider>
    </Frame>
  );
}

export default function SelectBorderDetail() {
  return (
    <DoDontDrawing
      label="A wide select with a border, and one without"
      do={{
        text: "Give a wide select a border. It holds the value and the chevron together.",
        children: <Plant border />,
      }}
      dont={{
        text: "Leave the border out. At rest, the value and the chevron look unrelated.",
        children: <Plant />,
      }}
    />
  );
}
