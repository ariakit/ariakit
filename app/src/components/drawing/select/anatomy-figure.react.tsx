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
  comboboxItem,
  comboboxItemCheck,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "ComboboxProvider",
    side: "end",
    at: 0.08,
    provider: true,
    text: "Holds the state, and shares it with the other parts.",
    props: [
      {
        name: "selectedValue",
        text: "The picked item, or a list of them when people can pick several.",
      },
      { name: "open", text: "Whether the popup shows." },
    ],
  },
  {
    name: "ComboboxSelectLabel",
    side: "start",
    text: "Names the select. A click on it moves the focus there.",
  },
  {
    name: "ComboboxSelect",
    side: "start",
    at: 0.85,
    text: "The button that shows the value and opens the list.",
    props: [
      {
        name: "showOnKeyDown",
        text: "Whether the arrow keys open the list.",
      },
    ],
  },
  {
    name: "ComboboxSelectedValue",
    side: "start",
    textOnly: true,
    text: "The text of the value. The select shows it by default, so add it only to change the text or to put something beside it.",
    props: [{ name: "fallback", text: "The text when there is no value yet." }],
  },
  {
    name: "ComboboxSelectArrow",
    side: "end",
    text: "Points to the side where the list opens.",
  },
  {
    name: "ComboboxPopover",
    side: "end",
    at: 0.95,
    text: "The popup with the items. It opens at the select, and turns to the other side when there’s no room.",
    props: [
      {
        name: "gutter",
        text: "The space between the select and the popup.",
        mark: (boxes) =>
          getSpaceBelow(boxes.ComboboxSelect, boxes.ComboboxPopover),
      },
      {
        name: "sameWidth",
        text: "Makes the popup as wide as the select. With the “content” shift, the items get that width instead.",
      },
      {
        name: "shift",
        text: "Moves it sideways. With “content”, the items line up with the text in the select.",
      },
      {
        name: "portal",
        text: "Puts it at the end of the page, so nothing cuts it off.",
      },
    ],
  },
  {
    name: "ComboboxItem",
    side: "end",
    text: "One option. A click or the Enter key selects it.",
    props: [
      { name: "value", text: "The value, which is also its text by default." },
      { name: "hideOnClick", text: "Whether a click closes the list." },
    ],
  },
  {
    name: "ComboboxItemCheck",
    side: "start",
    text: "A check mark that shows only on the selected item.",
  },
];

const fruits = ["Apple", "Banana", "Orange"];

export default function SelectAnatomyFigure() {
  const store = ak.useComboboxStore({ defaultSelectedValue: "Apple" });
  const popup = useAnatomyPopup(store);
  return (
    <Anatomy
      label="The parts of a select"
      parts={parts}
      defaultPart="ComboboxSelect"
      width={232}
      height="14rem"
    >
      <ak.ComboboxProvider store={store}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
          <ak.ComboboxSelectLabel
            data-part="ComboboxSelectLabel"
            className="justify-self-start"
          >
            Favorite fruit
          </ak.ComboboxSelectLabel>
          <ak.ComboboxSelect
            data-part="ComboboxSelect"
            {...comboboxSelect.jsx({
              $kind: "field",
              className: "items-center justify-between",
            })}
          >
            <span data-part="ComboboxSelectedValue">
              <ak.ComboboxSelectedValue />
            </span>
            <ak.ComboboxSelectArrow data-part="ComboboxSelectArrow" />
          </ak.ComboboxSelect>
        </div>
        <ak.ComboboxPopover
          data-part="ComboboxPopover"
          sameWidth
          gutter={8}
          shift="content"
          {...popup}
          {...comboboxPopover.jsx({ className: "transition-none" })}
        >
          {fruits.map((fruit) => (
            <ak.ComboboxItem
              key={fruit}
              value={fruit}
              data-part={fruit === "Banana" ? "ComboboxItem" : undefined}
              {...comboboxItem.jsx()}
            >
              <ak.ComboboxItemCheck
                data-part={fruit === "Apple" ? "ComboboxItemCheck" : undefined}
                {...comboboxItemCheck.jsx()}
              />
              {fruit}
            </ak.ComboboxItem>
          ))}
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
    </Anatomy>
  );
}
