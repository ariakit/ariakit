import {
  Composite,
  CompositeItem,
  CompositeProvider,
  CompositeRow,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { useState } from "react";

const rows = [
  { Euro: "€", Pound: "£", Yen: "¥", Cent: "¢" },
  { Copyright: "©", Registered: "®", Trademark: "™", Degree: "°" },
];

export default function Example() {
  const [text, setText] = useState("");
  return (
    <div className="grid w-60 max-w-full gap-3">
      <input
        aria-label="Message"
        value={text}
        onChange={(event) => setText(event.target.value)}
        {...input.jsx({ className: "min-w-0" })}
      />
      <CompositeProvider>
        <Composite role="grid" aria-label="Symbols" className="grid gap-1">
          {rows.map((row, index) => (
            <CompositeRow
              key={index}
              role="row"
              className="grid grid-cols-4 gap-1"
            >
              {Object.entries(row).map(([name, symbol]) => (
                <CompositeItem
                  key={name}
                  role="gridcell"
                  aria-label={name}
                  onClick={() => setText(text + symbol)}
                  {...button.jsx({ $lightnessPush: true, $px: "sm" })}
                >
                  {symbol}
                </CompositeItem>
              ))}
            </CompositeRow>
          ))}
        </Composite>
      </CompositeProvider>
    </div>
  );
}
