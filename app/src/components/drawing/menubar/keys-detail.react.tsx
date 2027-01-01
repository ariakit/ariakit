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
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardBar, HeardLine } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { KeyArrows, KeyCaption, readKeyMoves } from "../key-arrows.react.tsx";
import type { KeyMoves } from "../key-arrows.react.tsx";
import { Arrow, Lines, Outline, Tag } from "../marks.react.tsx";
import { getBox, useMeasure } from "../measure.ts";
import type { Box } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const menus = {
  File: ["New tab", "Print"],
  Edit: ["Undo", "Redo"],
  View: ["Zoom in", "Zoom out"],
  Tools: ["Spelling", "Word count"],
  // An item without a menu, so Down goes nowhere.
  Help: [],
};

/** The longest lines of the screen reader, which wrap on a phone. */
const longest = {
  around: { name: "", role: "menu bar", states: [] },
  item: {
    name: "Tools",
    role: "menu item",
    states: ["opens a menu", "collapsed", "4 of 5"],
  },
};

/** The space between an arrow and the items at its ends. */
const SPACE = 4;

/** The space between the bar and a menu, which has room for an arrow. */
const GUTTER = 36;

interface KeysProps {
  bar: KeyMoves;
  /** The element with the focus, which can also be in the menu. */
  focus: Box;
  focusName: string;
  /** The key between the bar and the menu. */
  menuKey: "Down" | "Escape" | null;
}

function getItemId(name: string) {
  return `menubar-drawing-${name}`;
}

export default function MenubarKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  // From the middle, each key goes to another item.
  const store = ak.useMenubarStore({ defaultActiveId: getItemId("View") });

  const drawing = useMeasure(stageRef, (stage) => {
    const menubar = stage.querySelector("[role=menubar]");
    const barItem = store.item(store.getState().activeId)?.element;
    if (!menubar || !barItem) return null;
    const { activeElement } = stage.ownerDocument;
    const menu = activeElement?.closest("[role=menu]");
    const isInMenu = !!menu && menubar.contains(menu);
    // After a click on an item of the bar, the focus is on the menu itself.
    const isOnMenu = isInMenu && menu === activeElement;
    const focused = isInMenu && activeElement ? activeElement : barItem;
    const bar = readKeyMoves({
      store,
      stage,
      orientation: "horizontal",
      // In a menu, Home and End go to its own items.
      targets: isInMenu
        ? { Left: store.previous(), Right: store.next() }
        : undefined,
    });
    if (!bar) return null;
    const hasMenu = barItem.getAttribute("aria-haspopup") === "menu";
    const heard = readHeard(focused);
    const keys: KeysProps = {
      bar,
      focus: getBox(focused, stage),
      focusName: isOnMenu ? `the ${heard.name} menu` : (heard.name ?? ""),
      menuKey: isInMenu ? "Escape" : hasMenu ? "Down" : null,
    };
    const around = isInMenu && !isOnMenu ? menu : menubar;
    return { keys, heardAround: readHeard(around), heard };
  });

  return (
    <Drawing label="Where each key goes from a menubar item, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <Overlay {...drawing.keys} />}
        >
          <div className="@container">
            {/* Room for the arrows above the bar, and for a menu below it. */}
            <div className="flex justify-center px-2 pt-20 pb-36">
              <ak.Menubar
                store={store}
                aria-label={hasLabel ? "Editor" : undefined}
                className="flex w-full max-w-90 gap-1"
              >
                {Object.entries(menus).map(([name, items]) => {
                  const props = {
                    id: getItemId(name),
                    // The names also fit on a phone with a larger font.
                    ...popoverDisclosure.jsx({
                      $px: "none",
                      // Equal widths leave room for the labels of the keys.
                      className: "flex-1 text-[min(1rem,4.75cqw)]",
                    }),
                  };
                  if (!items.length) {
                    return (
                      <ak.MenuItem key={name} {...props}>
                        {name}
                      </ak.MenuItem>
                    );
                  }
                  return (
                    <ak.MenuProvider key={name}>
                      <ak.MenuItem render={<ak.MenuButton />} {...props}>
                        {name}
                      </ak.MenuItem>
                      <ak.Menu
                        gutter={GUTTER}
                        // Below the bar, where the drawing has room for it.
                        flip={false}
                        overflowPadding={24}
                        {...popover.jsx({
                          $rounded: "lg",
                          $innerRounded: true,
                          $p: 1,
                          className: "min-w-28 text-sm",
                        })}
                      >
                        {items.map((item) => (
                          <ak.MenuItem key={item} {...comboboxItem.jsx()}>
                            {item}
                          </ak.MenuItem>
                        ))}
                      </ak.Menu>
                    </ak.MenuProvider>
                  );
                })}
              </ak.Menubar>
            </div>
          </div>
        </Stage>
        <HeardBar>
          <HeardLine
            heard={drawing?.heardAround}
            longest={longest.around}
            quiet
          />
          <HeardLine heard={drawing?.heard} longest={longest.item} />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <Switch label="aria-label" checked={hasLabel} onChange={setHasLabel} />
        <DrawingStatus>{drawing && <Result {...drawing.keys} />}</DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

function Result({ bar, focusName, menuKey }: KeysProps) {
  const others = {
    Down: { keys: ["Down"], name: "its menu" },
    Escape: { keys: ["Escape"], name: bar.name },
  };
  return (
    <KeyCaption
      name={focusName}
      moves={bar.moves}
      others={menuKey ? [others[menuKey]] : []}
    />
  );
}

function Overlay({ bar, focus, menuKey }: KeysProps) {
  const { active } = bar;
  const x = (active.left + active.right) / 2;
  const top = active.bottom + SPACE;
  const bottom = active.bottom + GUTTER - SPACE;
  const points = [
    { x, y: top },
    { x, y: bottom },
  ];
  return (
    <>
      <Lines>
        <Outline box={focus} radius={6} />
        {menuKey && (
          <Arrow points={menuKey === "Down" ? points : points.reverse()} />
        )}
      </Lines>
      <KeyArrows {...bar} />
      {menuKey && (
        <Tag x={x + SPACE} y={(top + bottom) / 2} anchor="start">
          {menuKey}
        </Tag>
      )}
    </>
  );
}
