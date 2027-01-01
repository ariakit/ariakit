import { Focusable } from "@ariakit/react";
import { frame } from "@ariakit/ui/styles/frame";
import { useState } from "react";

export default function Example() {
  const [hint, setHint] = useState(false);
  return (
    <div className="grid w-full max-w-72 gap-2">
      <Focusable
        role="region"
        aria-label="House rules"
        onFocusVisible={() => setHint(true)}
        onBlur={() => setHint(false)}
        {...frame.jsx({
          $layer: true,
          $lighten: true,
          $border: true,
          $rounded: "xl",
          $p: 4,
          className:
            "grid h-32 gap-3 overflow-auto ak-outline ak-outline-brand focus-visible:outline-2 data-focus-visible:outline-2",
        })}
      >
        <p>Check in after 3 p.m. The key is in the box by the front door.</p>
        <p>Keep the music low after 10 p.m., because the walls are thin.</p>
        <p>Put the glass in the green bin and the paper in the blue one.</p>
        <p>Check out before 11 a.m., and leave the key on the table.</p>
      </Focusable>
      <p>{hint ? "Press ↓ to scroll" : "4 rules"}</p>
    </div>
  );
}
