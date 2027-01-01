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
import {
  CheckboxDescription,
  CheckboxField,
  CheckboxLabel,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { LightbulbIcon, LightbulbOffIcon } from "lucide-react";
import { useState } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

interface LightProps {
  /** Whether the switch changes nothing until a person presses a button. */
  waits?: boolean;
}

function Light({ waits }: LightProps) {
  const [checked, setChecked] = useState(true);
  const [saved, setSaved] = useState(false);
  const on = waits ? saved : checked;
  // Forced colors remove the surface of the bulb, so its icon also differs.
  const Bulb = on ? LightbulbIcon : LightbulbOffIcon;
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      $gap="auto"
      className="grid w-72 max-w-full text-sm shadow-sm"
    >
      <div className="flex items-center gap-3">
        <Frame
          aria-hidden
          $layer={on ? "warning" : true}
          $lightnessOffset={!on}
          $rounded="full"
          $p={2}
        >
          <Bulb className="size-5" />
        </Frame>
        <CheckboxField
          $mark="switch"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
          className="grow flex-row-reverse items-center"
        >
          <CheckboxLabel>Porch light</CheckboxLabel>
          <CheckboxDescription>
            {on ? "The light is on" : "The light is off"}
          </CheckboxDescription>
        </CheckboxField>
      </div>
      {waits && (
        <Button $border onClick={() => setSaved(checked)}>
          Save
        </Button>
      )}
    </Frame>
  );
}

export default function CheckboxSwitchDetail() {
  return (
    <DoDontDrawing
      label="A switch that works at once, and one that waits for a button"
      do={{
        text: "Apply the change at once. The switch and the light always say the same.",
        children: <Light />,
      }}
      dont={{
        text: "Make the switch wait for a button. It can say on while the light is off.",
        children: <Light waits />,
      }}
    />
  );
}
