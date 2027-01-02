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
import { ComboboxSelectLabel } from "@ariakit/ui/components/combobox.ariakit.react";
import { comboboxItem, comboboxSelect } from "@ariakit/ui/styles/combobox";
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
import type { KeyMoves } from "../key-arrows.react.tsx";
import {
  ClosedList,
  getItemPlace,
  getLetterTarget,
  getListPlaces,
  getRoundBox,
  ListColumn,
  ListHeard,
  ListOverlay,
  listPopoverProps,
} from "../list-keys.react.tsx";
import type { ListWay } from "../list-keys.react.tsx";
import { Ink } from "../marks.react.tsx";
import { useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

// Each name starts with a letter of its own.
const names = ["Apple", "Banana", "Grape", "Mango", "Orange"];
const disabledName = "Grape";
const enabledNames = names.filter((name) => name !== disabledName);

// Without the label, the name is longer.
const longest: Heard[][] = [
  [{ name: "", role: "combo box", states: ["Banana", "collapsed"] }],
  [
    { name: "", role: "list box", states: [] },
    { name: "Banana", role: "option", states: ["selected", "2 of 5"] },
  ],
];

/** The longest texts of the result, which keep room for them. */
const longestTexts = [
  "From the button, Enter, Space, Down, and Up open the list at Orange. M picks Mango and keeps the list closed.",
  "From Mango, Up goes to Banana, Down to Orange, and A to Apple. Enter picks Mango, and Escape keeps Banana.",
];

function getItemId(name: string) {
  return `select-drawing-${name}`;
}

function getItemName(id?: string | null) {
  return names.find((name) => getItemId(name) === id);
}

export default function SelectKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const store = ak.useComboboxStore({ defaultSelectedValue: "Banana" });
  const open = ak.useStoreState(store, "open");

  const drawing = useMeasure(stageRef, (stage) => {
    const button = stage.querySelector("#select-drawing-button");
    const listElement = stage.querySelector("[role=listbox]");
    const places = getListPlaces(stage);
    if (!button) return null;
    if (!places) return null;
    const { open, activeId, selectedValue: value } = store.getState();
    const { list, items } = places;
    const control = getRoundBox(button, stage);
    const activeName = getItemName(activeId);
    const name = (open && activeName) || value;
    const item = items[name];
    if (!item) return null;

    if (!open) {
      const letter = getLetterTarget(enabledNames, value);
      const to = letter && items[letter];
      const ways: ListWay[] = [
        {
          keys: ["Enter", "Space", "Down", "Up"],
          from: control,
          to: item,
          side: "end",
        },
      ];
      if (to) {
        ways.push({ keys: [letter.charAt(0)], from: control, to });
      }
      return {
        name,
        value,
        letter,
        overlay: { focus: control, list, open, ways },
        heard: readHeard(button),
      };
    }

    if (!activeName) {
      // Such as after the pointer leaves the list.
      const moves = readKeyMoves({
        store,
        stage,
        orientation: "vertical",
        active: button,
        targets: { Down: store.first(), Up: store.last() },
        getPart: getItemPlace,
      });
      return {
        name,
        value,
        moves: moves && { ...moves, name: "the button" },
        overlay: { focus: control, list, open, moves },
        heard: readHeard(button),
      };
    }

    const up = store.up();
    const down = store.down();
    const letter = getLetterTarget(enabledNames, name, [
      getItemName(up),
      getItemName(down),
    ]);
    const moves = readKeyMoves({
      store,
      stage,
      orientation: "vertical",
      targets: {
        Up: up,
        Down: down,
        ...(letter && { [letter.charAt(0)]: getItemId(letter) }),
      },
      getPart: getItemPlace,
    });
    const option = stage.querySelector(`#${getItemId(name)}`);
    return {
      name,
      value,
      moves,
      overlay: {
        list,
        open,
        moves,
        ways: [{ keys: ["Enter", "Escape"], from: item, to: control }],
      },
      heardList: listElement && readHeard(listElement),
      heard: option && readHeard(option),
    };
  });

  return (
    <Drawing label="Where each key goes in a select, and what a screen reader reads">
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
                  <ComboboxSelectLabel id="select-drawing-label">
                    Fruit
                  </ComboboxSelectLabel>
                )}
              </div>
              <ak.ComboboxSelect
                id="select-drawing-button"
                {...comboboxSelect.jsx({
                  $kind: "field",
                  className: "w-full items-center justify-between",
                })}
              />
              <ak.ComboboxPopover
                id="select-drawing-list"
                {...listPopoverProps}
              >
                {names.map((name) => (
                  <ak.ComboboxItem
                    key={name}
                    id={getItemId(name)}
                    value={name}
                    disabled={name === disabledName}
                    {...comboboxItem.jsx()}
                  />
                ))}
              </ak.ComboboxPopover>
            </ak.ComboboxProvider>
            <ClosedList names={names} disabledName={disabledName} open={open} />
          </ListColumn>
        </Stage>
        <ListHeard
          around={drawing?.heardList}
          heard={drawing?.heard}
          longest={longest}
        />
      </DrawingBox>
      <DrawingControls>
        <Switch
          label="ComboboxSelectLabel"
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
  /** The active option, or the selected one while the list is closed. */
  name: string;
  value: string;
  moves?: KeyMoves | null;
  /** The option that its letter picks while the list is closed. */
  letter?: string;
}

function Result({ name, value, moves, letter }: ResultProps) {
  if (!moves) {
    return (
      <>
        From the button, Enter, Space, Down, and Up open the list at{" "}
        <Ink tone="guide">{value}</Ink>.{" "}
        {letter && `${letter[0]} picks ${letter} and keeps the list closed.`}
      </>
    );
  }
  return (
    <>
      <KeyCaption {...moves} />{" "}
      {name === value
        ? `Enter and Escape keep ${value}.`
        : `Enter picks ${name}, and Escape keeps ${value}.`}
    </>
  );
}
