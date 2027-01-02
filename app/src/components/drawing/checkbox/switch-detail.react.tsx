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
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardContent,
  CheckboxCardDescription,
  CheckboxCardLabel,
  CheckboxCardSlot,
} from "@ariakit/ui/components/checkbox.ariakit.react";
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
    <div className="grid w-72 max-w-full gap-2 text-sm">
      <CheckboxCard
        $mark="switch"
        checked={checked}
        onChange={(event) => setChecked(event.target.checked)}
      >
        <CheckboxCardSlot
          aria-hidden
          $layer={on ? "warning" : true}
          $lightnessOffset={!on}
          $size="xl"
          $rowSpan={2}
          $rounded="full"
        >
          <Bulb />
        </CheckboxCardSlot>
        <CheckboxCardContent>
          <CheckboxCardLabel>Porch light</CheckboxCardLabel>
          <CheckboxCardDescription>
            {on ? "The light is on" : "The light is off"}
          </CheckboxCardDescription>
        </CheckboxCardContent>
        <CheckboxCardCheck className="self-center" />
      </CheckboxCard>
      {waits && (
        <Button $lightnessPush onClick={() => setSaved(checked)}>
          Save
        </Button>
      )}
    </div>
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
