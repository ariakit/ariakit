/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useComboboxStore } from "@ariakit/react";
import type * as ui from "@ariakit/ui/components/combobox.ariakit.react";
import {
  ComboboxField,
  ComboboxItem,
  ComboboxItemCheck,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "ComboboxProvider",
    side: "end",
    at: 0.03,
    provider: true,
    text: "Holds the value and the open state.",
    props: [
      { name: "selectedValue", text: "The value, when your code keeps it." },
      { name: "setSelectedValue", text: "Runs when the value changes." },
      {
        name: "defaultSelectedValue",
        text: "The value at first. Without it, the first option.",
      },
    ],
  },
  {
    name: "ComboboxField",
    side: "end",
    at: 0.3,
    text: "Puts the label above the select, and a hint or an error below it. The select then looks like a text field.",
    props: [{ name: "$orientation", text: "Puts the label beside it." }],
  },
  {
    name: "ComboboxSelectLabel",
    side: "start",
    text: "Names the select. A click on it moves the focus there.",
  },
  {
    name: "ComboboxSelect",
    side: "start",
    text: "The button that shows the value and opens the list.",
    props: [
      { name: "name", text: "The name of the value in a form." },
      { name: "icon", text: "An icon beside the value." },
      { name: "displayValue", text: "What it shows instead of the value." },
      { name: "placeholder", text: "What it shows without a value." },
      { name: "$kind", text: "The look: a button, or a field." },
    ],
  },
  {
    name: "ComboboxPopover",
    side: "end",
    at: 0.95,
    text: "The popup with the options.",
    props: [
      { name: "gutter", text: "The space between it and the select." },
      { name: "portal", text: "Puts it at the end of the page." },
    ],
  },
  {
    name: "ComboboxItem",
    side: "end",
    text: "An option. A click or the Enter key selects it.",
    props: [
      { name: "value", text: "The value, and the text without children." },
      {
        name: "checkmark",
        text: "Adds the ComboboxItemCheck before or after the text.",
      },
      { name: "icon", text: "An icon on the other side." },
    ],
  },
  {
    name: "ComboboxItemCheck",
    side: "start",
    text: "The mark of the selected option. It keeps its space in the others, so all texts line up.",
  },
];

const grinds = ["Espresso", "Filter", "French press"];

export default function SelectFieldAnatomyFigure() {
  const combobox = useComboboxStore({ defaultSelectedValue: "Filter" });
  const popup = useAnatomyPopup(combobox);
  return (
    <Anatomy
      label="The parts of a select field"
      parts={parts}
      defaultPart="ComboboxSelect"
      width={256}
      height="14.5rem"
    >
      <ComboboxProvider store={combobox}>
        <ComboboxField data-part="ComboboxField">
          <ComboboxSelectLabel data-part="ComboboxSelectLabel">
            Grind
          </ComboboxSelectLabel>
          <ComboboxSelect data-part="ComboboxSelect" />
        </ComboboxField>
        <ComboboxPopover
          data-part="ComboboxPopover"
          {...popup}
          className="transition-none"
        >
          {grinds.map((grind, index) => (
            <ComboboxItem
              key={grind}
              value={grind}
              data-part={index === 0 ? "ComboboxItem" : undefined}
            >
              <ComboboxItemCheck
                data-part={index === 1 ? "ComboboxItemCheck" : undefined}
              />
              {grind}
            </ComboboxItem>
          ))}
        </ComboboxPopover>
      </ComboboxProvider>
    </Anatomy>
  );
}
