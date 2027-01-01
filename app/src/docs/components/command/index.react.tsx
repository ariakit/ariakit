import { Command } from "@ariakit/react";
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import { badge, badgeLabel } from "@ariakit/ui/styles/badge";
import { button, buttonLabel } from "@ariakit/ui/styles/button";
import { useState } from "react";

export default function Example() {
  const [checked, setChecked] = useState(false);
  return (
    <Command
      role="switch"
      aria-checked={checked}
      onClick={() => setChecked(!checked)}
      render={<div />}
      {...button.jsx({ $lightnessPush: true })}
    >
      <span {...buttonLabel.jsx()}>Airplane mode</span>
      <ButtonSlot $kind="box" aria-hidden>
        <span
          {...badge.jsx({
            $kind: checked ? "solid" : "tint",
            className: "w-10 justify-center",
          })}
        >
          <span {...badgeLabel.jsx()}>{checked ? "On" : "Off"}</span>
        </span>
      </ButtonSlot>
    </Command>
  );
}
