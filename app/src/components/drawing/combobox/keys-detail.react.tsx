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
  ComboboxInput,
  ComboboxLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import type { Heard } from "../heard.ts";
import { readHeard } from "../heard.ts";
import { KeyCaption, readKeyMoves } from "../key-arrows.react.tsx";
import type { KeyMoves, KeyTarget } from "../key-arrows.react.tsx";
import {
  ClosedList,
  getItemPlace,
  getListPlaces,
  getRoundBox,
  ListColumn,
  ListHeard,
  ListOverlay,
  listPopoverProps,
} from "../list-keys.react.tsx";
import type { ListWay } from "../list-keys.react.tsx";
import { useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const names = ["Apple", "Banana", "Grape", "Mango", "Orange"];

// Without the label, the name is longer, and so is the value after a pick.
const longest: Heard[][] = [
  [{ name: "", role: "combo box", states: ["Banana", "collapsed"] }],
  [
    { name: "", role: "combo box", states: ["Banana", "expanded"] },
    { name: "Banana", role: "option", states: ["2 of 5"] },
  ],
];

/** The longest texts of the result, which keep room for them. */
const longestTexts = [
  "From Orange, Up goes to Mango and Down to the input. Enter puts Orange in the input, and Escape only closes the list.",
  "From Banana, Up goes to Apple and Down to Grape. Enter puts Banana in the input, and Escape only closes the list.",
];

function getItemId(name: string) {
  return `combobox-drawing-${name}`;
}

function getItemName(id?: string | null) {
  return names.find((name) => getItemId(name) === id);
}

export default function ComboboxKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const store = ak.useComboboxStore();
  const open = ak.useStoreState(store, "open");

  const drawing = useMeasure(stageRef, (stage) => {
    const inputElement = stage.querySelector("#combobox-drawing-input");
    const places = getListPlaces(stage);
    if (!inputElement) return null;
    if (!places) return null;
    const { open, activeId } = store.getState();
    const { list, items } = places;
    const input = getRoundBox(inputElement, stage);
    const heardInput = readHeard(inputElement);
    const overlay = { focus: input, list, open };

    if (!open) {
      const { Apple: first, Banana: second } = items;
      if (!first || !second) return null;
      // No option is active at first, so the way ends between two of them.
      const to = { ...list, top: first.top, bottom: second.bottom };
      const ways: ListWay[] = [
        { keys: ["Down", "Up"], from: input, to, side: "end" },
      ];
      return { overlay: { ...overlay, ways }, heard: heardInput };
    }

    const name = getItemName(activeId);
    const option = name && stage.querySelector(`#${getItemId(name)}`);
    // The input comes before the first option, and after the last one.
    const targets = option
      ? { Up: store.up(), Down: store.down() }
      : { Down: store.first(), Up: store.last() };
    const moves = readKeyMoves({
      store,
      stage,
      orientation: "vertical",
      active: option || inputElement,
      targets,
      getPart: getItemPlace,
    });
    const from = name && items[name];
    if (!option || !from) {
      return {
        moves: moves && { ...moves, name: "the input" },
        overlay: { ...overlay, moves },
        heard: heardInput,
      };
    }
    const back = Object.entries(targets)
      .filter(([, id]) => !id)
      .map(([key]) => key);
    return {
      moves,
      name,
      others: back.length ? [{ keys: back, name: "the input" }] : [],
      overlay: {
        ...overlay,
        moves,
        ways: [{ keys: [...back, "Enter", "Escape"], from, to: input }],
      },
      heardInput,
      heard: readHeard(option),
    };
  });

  return (
    <Drawing label="Where each key goes in a combobox, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <ListOverlay {...drawing.overlay} />}
        >
          <ListColumn>
            <ak.ComboboxProvider store={store}>
              {/* Without the label, its place stays empty. */}
              <div className="mb-2 min-h-lh">
                {hasLabel && (
                  <ComboboxLabel id="combobox-drawing-label">
                    Fruit
                  </ComboboxLabel>
                )}
              </div>
              <ComboboxInput
                id="combobox-drawing-input"
                autoComplete="none"
                placeholder="Search"
              />
              <ak.ComboboxPopover
                id="combobox-drawing-list"
                {...listPopoverProps}
              >
                {names.map((name) => (
                  <ak.ComboboxItem
                    key={name}
                    id={getItemId(name)}
                    value={name}
                    {...comboboxItem.jsx({ $hoverOffset: true })}
                  />
                ))}
              </ak.ComboboxPopover>
            </ak.ComboboxProvider>
            <ClosedList names={names} open={open} />
          </ListColumn>
        </Stage>
        <ListHeard
          around={drawing?.heardInput}
          heard={drawing?.heard}
          longest={longest}
        />
      </DrawingBox>
      <DrawingControls>
        <Switch
          label="ComboboxLabel"
          checked={hasLabel}
          onChange={setHasLabel}
        />
        <DrawingStatus texts={longestTexts}>
          {drawing && <Result {...drawing} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultProps {
  /** The active option. */
  name?: string;
  moves?: KeyMoves | null;
  /** The keys that go back to the input. */
  others?: KeyTarget[];
}

function Result({ name, moves, others }: ResultProps) {
  if (!moves) {
    return "From the input, Down, Up, and any letter open the list. No option is active yet.";
  }
  return (
    <>
      <KeyCaption {...moves} others={others} />{" "}
      {name
        ? `Enter puts ${name} in the input, and Escape only closes the list.`
        : "Letters go into the input."}
    </>
  );
}
