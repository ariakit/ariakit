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
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { IconDots } from "@tabler/icons-react";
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
import { useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

// Each name starts with a letter of its own.
const names = ["Edit", "Share", "Copy", "Delete", "Report"];
const disabledName = "Delete";

// Without the label, the name is longer.
const longest: Heard[][] = [
  [{ name: "", role: "button", states: ["opens a menu", "collapsed"] }],
  [
    { name: "", role: "menu", states: [] },
    { name: "Delete", role: "menu item", states: ["unavailable", "4 of 5"] },
  ],
];

function getItemId(name: string) {
  return `menu-drawing-${name}`;
}

function getItemName(id?: string | null) {
  return names.find((name) => getItemId(name) === id);
}

export default function MenuKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const [accessible, setAccessible] = useState(false);
  const store = ak.useMenuStore();
  const open = ak.useStoreState(store, "open");

  const drawing = useMeasure(stageRef, (stage) => {
    const buttonElement = stage.querySelector("#menu-drawing-button");
    const menu = stage.querySelector("[role=menu]");
    const places = getListPlaces(stage);
    if (!buttonElement) return null;
    if (!places) return null;
    const { open, activeId } = store.getState();
    const { list, items } = places;
    const { Edit: first, Report: last } = items;
    if (!first || !last) return null;
    const button = getRoundBox(buttonElement, stage);
    const read = (element: Element, targets: Record<string, string>) =>
      readKeyMoves({
        store,
        stage,
        orientation: "vertical",
        active: element,
        targets,
        getPart: getItemPlace,
      });

    if (!open || !menu) {
      const ways: ListWay[] = [
        {
          keys: ["Enter", "Space", "Down"],
          from: button,
          to: first,
          side: "end",
        },
        { keys: ["Up"], from: button, to: last },
      ];
      return {
        overlay: { focus: button, list, open, ways },
        heard: readHeard(buttonElement),
      };
    }

    const name = getItemName(activeId);
    const item = name && stage.querySelector(`#${getItemId(name)}`);
    if (!item) {
      // Such as after a click on the button, which doesn't go to an item.
      const moves = read(menu, {
        Down: getItemId("Edit"),
        Up: getItemId("Report"),
      });
      return {
        moves: moves && { ...moves, name: "the menu" },
        overlay: { focus: list, list, open, moves },
        heard: readHeard(menu),
      };
    }

    const up = store.up();
    const down = store.down();
    const letter = getLetterTarget(
      names.filter((name) => accessible || name !== disabledName),
      name,
      [getItemName(up), getItemName(down)],
    );
    const moves = read(item, {
      ...(up && { Up: up }),
      ...(down && { Down: down }),
      ...(letter && { [letter.charAt(0)]: getItemId(letter) }),
    });
    const from = items[name];
    // Enter does nothing on a disabled item.
    const keys = name === disabledName ? ["Escape"] : ["Enter", "Escape"];
    return {
      moves,
      others: [{ keys, name: "the button" }],
      overlay: {
        list,
        open,
        moves,
        ways: from && [{ keys, from, to: button }],
      },
      heardMenu: readHeard(menu),
      heard: readHeard(item),
    };
  });

  return (
    <Drawing label="Where each key goes in a menu, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <ListOverlay {...drawing.overlay} />}
        >
          <ListColumn>
            <ak.MenuProvider store={store}>
              <ak.MenuButton
                id="menu-drawing-button"
                aria-label={hasLabel ? "Actions" : undefined}
                render={
                  <Button $lightnessPush className="justify-self-start" />
                }
              >
                <ButtonSlot>
                  <IconDots aria-hidden />
                </ButtonSlot>
              </ak.MenuButton>
              <ak.Menu id="menu-drawing-list" {...listPopoverProps}>
                {names.map((name) => (
                  <ak.MenuItem
                    key={name}
                    id={getItemId(name)}
                    disabled={name === disabledName}
                    accessibleWhenDisabled={accessible}
                    {...comboboxItem.jsx()}
                  >
                    {name}
                  </ak.MenuItem>
                ))}
              </ak.Menu>
            </ak.MenuProvider>
            <ClosedList names={names} disabledName={disabledName} open={open} />
          </ListColumn>
        </Stage>
        <ListHeard
          around={drawing?.heardMenu}
          heard={drawing?.heard}
          longest={longest}
        />
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Switch
            label="aria-label"
            checked={hasLabel}
            onChange={setHasLabel}
          />
          <Switch
            label="accessibleWhenDisabled"
            checked={accessible}
            onChange={setAccessible}
          />
        </div>
        <DrawingStatus>
          {drawing?.moves ? (
            <KeyCaption {...drawing.moves} others={drawing.others} />
          ) : (
            "From the button, Enter, Space, and Down open the menu at Edit, and Up opens it at Report."
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
