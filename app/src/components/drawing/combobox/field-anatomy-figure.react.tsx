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
  ComboboxInput,
  ComboboxItem,
  ComboboxItemContent,
  ComboboxItemDescription,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxLabel,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { IconPlane } from "@tabler/icons-react";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "ComboboxField",
    side: "start",
    at: 0.4,
    text: "Puts the label above the input, and a hint or an error below it.",
    props: [{ name: "$orientation", text: "Puts the label beside the input." }],
  },
  {
    name: "Combobox",
    side: "end",
    at: 0.03,
    provider: true,
    text: "Holds the state, and adds the label, the input, and the popup for you. Its children are the options.",
    props: [
      { name: "label", text: "The text of the ComboboxLabel." },
      { name: "inputValue", text: "The text that people type." },
      { name: "setInputValue", text: "Runs when the text changes." },
      { name: "autoSelect", text: "Makes the first option active." },
      { name: "popover", text: "Props for the ComboboxPopover." },
    ],
  },
  {
    name: "ComboboxLabel",
    side: "start",
    text: "Names the input. A click on it moves the focus there.",
  },
  {
    name: "ComboboxInput",
    side: "start",
    at: 0.65,
    text: "The text field. The focus stays here while the arrow keys move between the options.",
    props: [{ name: "placeholder", text: "An example while it’s empty." }],
  },
  {
    name: "ComboboxPopover",
    side: "end",
    at: 0.95,
    text: "The popup with the options.",
    props: [
      { name: "gutter", text: "The space between it and the input." },
      { name: "portal", text: "Puts it at the end of the page." },
    ],
  },
  {
    name: "ComboboxItem",
    side: "end",
    text: "An option. A click or the Enter key puts its value in the input.",
    props: [
      { name: "value", text: "The text for the input." },
      { name: "checkmark", text: "Marks the selected options." },
    ],
  },
  {
    name: "ComboboxItemSlot",
    side: "start",
    text: "An icon or a picture beside the label.",
  },
  {
    name: "ComboboxItemLabel",
    side: "end",
    text: "The main text. With a description, put both in a ComboboxItemContent.",
  },
  {
    name: "ComboboxItemDescription",
    side: "end",
    text: "Quiet text below the label.",
  },
];

const airports = [
  { city: "Lisbon", name: "Humberto Delgado" },
  { city: "London", name: "Heathrow" },
];

export default function ComboboxFieldAnatomyFigure() {
  const combobox = useComboboxStore({ defaultInputValue: "L" });
  const popup = useAnatomyPopup(combobox);
  return (
    <Anatomy
      label="The parts of a combobox field"
      parts={parts}
      defaultPart="ComboboxItem"
      width={256}
      height="14.5rem"
    >
      <ComboboxProvider store={combobox}>
        <ComboboxField data-part="ComboboxField">
          <ComboboxLabel data-part="ComboboxLabel">From</ComboboxLabel>
          <ComboboxInput data-part="ComboboxInput" />
        </ComboboxField>
        <ComboboxPopover
          data-part="ComboboxPopover"
          {...popup}
          className="transition-none"
        >
          {airports.map((airport, index) => {
            const getName = (name: string) => (index === 0 ? name : undefined);
            return (
              <ComboboxItem
                key={airport.city}
                value={airport.city}
                data-part={index === 1 ? "ComboboxItem" : undefined}
              >
                <ComboboxItemSlot data-part={getName("ComboboxItemSlot")}>
                  <IconPlane aria-hidden />
                </ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel data-part={getName("ComboboxItemLabel")}>
                    {airport.city}
                  </ComboboxItemLabel>
                  <ComboboxItemDescription
                    data-part={getName("ComboboxItemDescription")}
                  >
                    {airport.name}
                  </ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
            );
          })}
        </ComboboxPopover>
      </ComboboxProvider>
    </Anatomy>
  );
}
