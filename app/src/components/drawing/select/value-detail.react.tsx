/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import {
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  comboboxItem,
  comboboxItemCheck,
  comboboxItemLabel,
  comboboxPopover,
  comboboxSelect,
  comboboxSelectArrow,
  comboboxSelectValue,
} from "@ariakit/ui/styles/combobox";
import { useState } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const prices: Record<string, string> = {
  Small: "$3.90",
  Medium: "$4.60",
  Large: "$5.20",
};
const sizes = Object.keys(prices);

interface SizeProps {
  size: string;
  setSize: (size: string) => void;
}

function SizeSelect({ size, setSize }: SizeProps) {
  return (
    <ComboboxProvider
      selectedValue={size}
      setSelectedValue={setSize}
      placement="bottom-end"
    >
      <ComboboxSelect aria-label="Size" $border />
      <ComboboxPopover aria-label="Size" className="min-w-36 text-sm">
        {sizes.map((name) => (
          <ComboboxItem key={name} value={name} checkmark="after" />
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

// A menu that looks like the select, so its text is the only difference.
function SizeMenu({ size, setSize }: SizeProps) {
  return (
    <ak.MenuProvider placement="bottom-end">
      <ak.MenuButton {...comboboxSelect.jsx({ $border: true })}>
        <span {...comboboxSelectValue.jsx()}>Size</span>
        <ak.MenuButtonArrow {...comboboxSelectArrow.jsx({ $mx: "closeGap" })} />
      </ak.MenuButton>
      <ak.Menu
        portal
        gutter={8}
        shift="content"
        {...comboboxPopover.jsx({ className: "min-w-36 text-sm" })}
      >
        {sizes.map((name) => (
          <ak.MenuItemRadio
            key={name}
            name="size"
            value={name}
            checked={name === size}
            onChange={() => setSize(name)}
            hideOnClick
            {...comboboxItem.jsx()}
          >
            <span {...comboboxItemLabel.jsx({ className: "flex-1" })}>
              {name}
            </span>
            <ak.MenuItemCheck {...comboboxItemCheck.jsx()} />
          </ak.MenuItemRadio>
        ))}
      </ak.Menu>
    </ak.MenuProvider>
  );
}

interface DrinkProps {
  menu?: boolean;
}

function Drink({ menu }: DrinkProps) {
  const [size, setSize] = useState("Medium");
  const SizeControl = menu ? SizeMenu : SizeSelect;
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      className="flex w-72 max-w-full flex-wrap items-center justify-between gap-3 text-sm shadow-sm"
    >
      <div>
        <p className="text-base font-medium">Oat flat white</p>
        <p className="ak-ink-70 tabular-nums">{prices[size]}</p>
      </div>
      <SizeControl size={size} setSize={setSize} />
    </Frame>
  );
}

export default function SelectValueDetail() {
  return (
    <DoDontDrawing
      label="A select that shows the size, and a menu button that doesn’t"
      do={{
        text: "Show the value in the button. People see at once which size they get.",
        children: <Drink />,
      }}
      dont={{
        text: "Use a menu button that says “Size”. People must open it to see the value.",
        children: <Drink menu />,
      }}
    />
  );
}
