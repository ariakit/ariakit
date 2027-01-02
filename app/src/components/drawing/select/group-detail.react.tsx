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
  /** Whether the select has a surface at rest. */
  surface?: boolean;
}

function Plant({ surface }: PlantProps) {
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
        <ComboboxSelect aria-label="Repeat" $lightnessPush={surface} />
        <ComboboxPopover aria-label="Repeat" className="text-sm">
          {intervals.map((interval) => (
            <ComboboxItem key={interval} value={interval} checkmark="after" />
          ))}
        </ComboboxPopover>
      </ComboboxProvider>
    </Frame>
  );
}

export default function SelectGroupDetail() {
  return (
    <DoDontDrawing
      label="A wide select with a surface, and one without"
      do={{
        text: "Use a surface or a border. It groups the value with the chevron.",
        children: <Plant surface />,
      }}
      dont={{
        text: "Leave out both. At rest, the value and the chevron look unrelated.",
        children: <Plant />,
      }}
    />
  );
}
