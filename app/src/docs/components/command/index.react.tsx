import { Command } from "@ariakit/react";
import { badge } from "@ariakit/ui/styles/badge";
import { button } from "@ariakit/ui/styles/button";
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
      Airplane mode
      <span
        aria-hidden
        {...badge.jsx({
          $layer: checked ? "brand" : true,
          className: "w-10 justify-center",
        })}
      >
        {checked ? "On" : "Off"}
      </span>
    </Command>
  );
}
