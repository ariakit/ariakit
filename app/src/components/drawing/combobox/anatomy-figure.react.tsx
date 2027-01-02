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
  comboboxGroupLabel,
  comboboxItem,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { input } from "@ariakit/ui/styles/input";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart, PartBoxes } from "../anatomy.react.tsx";
import { Anatomy, getSize, getSpaceBelow } from "../anatomy.react.tsx";

/** The width of the items, below the popup that they are in. */
function getItemsWidth(boxes: PartBoxes) {
  const { ComboboxPopover: popover, ComboboxGroup: group } = boxes;
  if (!popover) return null;
  if (!group) return null;
  return getSize({ ...popover, left: group.left, width: group.width }, "x");
}

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "ComboboxProvider",
    side: "end",
    at: 0.08,
    provider: true,
    text: "Holds the state, and shares it with the other parts. You can put your own elements between them.",
    props: [
      { name: "inputValue", text: "The text in the field." },
      { name: "selectedValue", text: "The picked item, or a list of them." },
      { name: "open", text: "Whether the popup shows." },
    ],
  },
  {
    name: "ComboboxLabel",
    side: "start",
    text: "Names the field. A click on it moves the focus there.",
  },
  {
    name: "Combobox",
    side: "start",
    text: "The text field. It keeps the focus while the arrow keys move through the items.",
    props: [
      {
        name: "autoSelect",
        text: "Makes the first item active while people type.",
      },
      {
        name: "autoComplete",
        text: "Tells if the items depend on the text, and can complete it.",
      },
    ],
  },
  {
    name: "ComboboxCancel",
    side: "end",
    text: "A button that clears the text and moves the focus to the field.",
    props: [
      { name: "hideWhenEmpty", text: "Shows it only when there is text." },
    ],
  },
  {
    name: "ComboboxPopover",
    side: "end",
    at: 0.97,
    text: "The popup with the items. It opens at the field, and turns to the other side when there’s no room.",
    props: [
      {
        name: "gutter",
        text: "The space between the field and the popup.",
        mark: (boxes) => getSpaceBelow(boxes.Combobox, boxes.ComboboxPopover),
      },
      {
        name: "sameWidth",
        text: "Makes the popup as wide as the field. With the “content” shift, the items get that width instead.",
        mark: getItemsWidth,
      },
      {
        name: "shift",
        text: "Moves it sideways. With “content”, the items line up with the text in the field.",
      },
      {
        name: "portal",
        text: "Puts it at the end of the page, so nothing cuts it off.",
      },
    ],
  },
  {
    name: "ComboboxGroup",
    side: "end",
    at: 0.25,
    text: "Items that belong together. Screen readers say the name of the group with its first item.",
  },
  {
    name: "ComboboxGroupLabel",
    side: "start",
    text: "Names the group.",
  },
  {
    name: "ComboboxItem",
    side: "end",
    text: "One suggestion. A click or the Enter key puts its value in the field.",
    props: [
      { name: "value", text: "The text that goes in the field." },
      { name: "focusOnHover", text: "Makes it active under the pointer." },
      { name: "hideOnClick", text: "Whether a click closes the popup." },
    ],
  },
  {
    name: "ComboboxItemValue",
    side: "start",
    text: "Shows the value, and marks the letters that people typed, so you can style them.",
  },
];

const fruits = ["Apple", "Grape", "Papaya"];

export default function ComboboxAnatomyFigure() {
  const combobox = ak.useComboboxStore({ defaultInputValue: "ap" });
  const popup = useAnatomyPopup(combobox);
  return (
    <Anatomy
      label="The parts of a combobox"
      parts={parts}
      defaultPart="ComboboxPopover"
      width={272}
      height="15rem"
    >
      <ak.ComboboxProvider store={combobox}>
        <div className="grid gap-2">
          <ak.ComboboxLabel data-part="ComboboxLabel">
            Your favorite fruit
          </ak.ComboboxLabel>
          <div className="relative grid grid-cols-[minmax(0,1fr)] items-center">
            <ak.Combobox
              data-part="Combobox"
              {...input.jsx({ className: "min-w-0" })}
            />
            <ak.ComboboxCancel
              data-part="ComboboxCancel"
              className="absolute inset-e-2.5 grid size-5 place-items-center"
            />
          </div>
        </div>
        <ak.ComboboxPopover
          data-part="ComboboxPopover"
          sameWidth
          gutter={8}
          shift="content"
          {...popup}
          {...comboboxPopover.jsx({ className: "transition-none" })}
        >
          <ak.ComboboxGroup data-part="ComboboxGroup">
            <ak.ComboboxGroupLabel
              data-part="ComboboxGroupLabel"
              {...comboboxGroupLabel.jsx()}
            >
              Fruits
            </ak.ComboboxGroupLabel>
            {fruits.map((fruit) => (
              <ak.ComboboxItem
                key={fruit}
                value={fruit}
                data-part={fruit === "Grape" ? "ComboboxItem" : undefined}
                {...comboboxItem.jsx()}
              >
                <ak.ComboboxItemValue
                  data-part={
                    fruit === "Apple" ? "ComboboxItemValue" : undefined
                  }
                  className="*:data-user-value:font-semibold"
                />
              </ak.ComboboxItem>
            ))}
          </ak.ComboboxGroup>
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
    </Anatomy>
  );
}
