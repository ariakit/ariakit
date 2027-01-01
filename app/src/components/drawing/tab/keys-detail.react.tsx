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
import { tab, tabList, tabPanels, tabs } from "@ariakit/ui/styles/tabs";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { formatList } from "../format.ts";
import { HeardText } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { Arrow, Ink, Lines, Outline, Tag } from "../marks.react.tsx";
import { getBox, useMeasure } from "../measure.ts";
import type { Box } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const groceries = {
  Fruit: "Apples and grapes",
  Fish: "Salmon and tuna",
  Bread: "Rye and pita",
  Meat: "Beef and pork",
  Tea: "Green and mint",
};

/** The space between an arrow and the parts at its ends. */
const SPACE = 4;

/** The space between the edge of a tab and the mark in it. */
const INSET = 5;

interface Move {
  /** The keys that go to the same tab. */
  keys: string[];
  name: string;
  box: Box;
  /** Whether it's the tab beside the active one. */
  near: boolean;
}

interface KeysProps {
  name: string;
  active: Box;
  moves: Move[];
  panel: Box;
  /** The text in the panel, where the arrow of the Tab key ends. */
  text: Box;
}

function getTabId(name: string) {
  return `tab-drawing-${name}`;
}

/** Finds the tabs that the keys go to from the active one. */
function getMoves(store: ak.TabStore, stage: HTMLElement, active: Element) {
  const elements = Array.from(stage.querySelectorAll("[role=tab]"));
  const targets = {
    Left: store.previous(),
    Right: store.next(),
    Home: store.first(),
    End: store.last(),
  };
  const moves = new Map<Element, Move>();
  for (const [key, id] of Object.entries(targets)) {
    const element = elements.find((element) => element.id === id);
    if (!element) continue;
    if (element === active) continue;
    const move = moves.get(element);
    if (move) {
      move.keys.push(key);
      continue;
    }
    const distance = elements.indexOf(element) - elements.indexOf(active);
    moves.set(element, {
      keys: [key],
      name: element.textContent ?? "",
      box: getBox(element, stage),
      near: Math.abs(distance) === 1,
    });
  }
  return Array.from(moves.values());
}

export default function TabKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const [disabled, setDisabled] = useState(false);
  // From the middle, each key goes to another tab.
  const store = ak.useTabStore({ defaultSelectedId: getTabId("Bread") });

  const drawing = useMeasure(stageRef, (stage) => {
    const { activeId, selectedId } = store.getState();
    const active = stage.querySelector(`#${activeId ?? selectedId}`);
    const list = stage.querySelector("[role=tablist]");
    const panel = stage.querySelector("[role=tabpanel]:not([hidden])");
    const text = panel?.querySelector("[data-part=text]");
    if (!active || !list || !panel || !text) return null;
    const inPanel = panel === stage.ownerDocument.activeElement;
    const keys: KeysProps = {
      name: active.textContent ?? "",
      active: getBox(active, stage),
      moves: getMoves(store, stage, active),
      panel: getBox(panel, stage),
      text: getBox(text, stage),
    };
    return {
      keys,
      heardList: inPanel ? null : readHeard(list),
      heard: readHeard(inPanel ? panel : active),
    };
  });

  return (
    <Drawing label="Where each key goes from a tab, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <Overlay {...drawing.keys} />}
        >
          <div className="@container">
            <div className="flex justify-center px-3 pt-20 pb-10 sm:px-4">
              <ak.TabProvider store={store}>
                <div {...tabs.jsx({ className: "w-full max-w-100" })}>
                  <ak.TabList
                    aria-label={hasLabel ? "Groceries" : undefined}
                    // All the tabs have to be in view for the arrows.
                    {...tabList.jsx({ $layout: "stretch" })}
                  >
                    {Object.keys(groceries).map((name) => (
                      <ak.Tab
                        key={name}
                        id={getTabId(name)}
                        disabled={disabled && name === "Meat"}
                        // The names also fit on a phone with a larger font.
                        {...tab.jsx({ className: "text-[min(1rem,5cqw)]" })}
                      >
                        {name}
                      </ak.Tab>
                    ))}
                  </ak.TabList>
                  <div {...tabPanels.jsx()}>
                    {Object.entries(groceries).map(([name, text]) => (
                      <ak.TabPanel key={name} tabId={getTabId(name)}>
                        {/* Room for the arrow of the Tab key. */}
                        <div className="pt-7">
                          <div data-part="text">{text}</div>
                        </div>
                      </ak.TabPanel>
                    ))}
                  </div>
                </div>
              </ak.TabProvider>
            </div>
          </div>
        </Stage>
        <div className="flex gap-x-3 gap-y-1 border-t border-(--ak-edge) px-3 py-3 text-sm max-sm:flex-col sm:items-center sm:px-4">
          <span className="ak-ink-70 shrink-0 text-xs">Screen reader</span>
          {/* On a phone, the list and the tab have a line each. The place of both
              stays when the focus is in the panel, which has only one. */}
          <div className="flex min-h-lh min-w-0 flex-wrap content-start gap-x-5 border-(--ak-edge) max-sm:min-h-[2lh] sm:border-s sm:ps-3">
            {drawing?.heardList && (
              <HeardText heard={drawing.heardList} quiet />
            )}
            {drawing && <HeardText heard={drawing.heard} />}
          </div>
        </div>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Switch
            label="aria-label"
            checked={hasLabel}
            onChange={setHasLabel}
          />
          <Switch label="disabled" checked={disabled} onChange={setDisabled} />
        </div>
        <DrawingStatus>{drawing && <Result {...drawing.keys} />}</DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

function Result({ name, moves }: KeysProps) {
  const ways = moves.map(({ keys, name }, index) => {
    const verb = keys.length > 1 ? "go to" : "goes to";
    return `${formatList(keys)} ${index ? "to" : verb} ${name}`;
  });
  return (
    <>
      From <Ink tone="guide">{name}</Ink>,{" "}
      {formatList([...ways, "Tab to the panel"])}.
    </>
  );
}

function getMiddle(box: Box) {
  return (box.left + box.right) / 2;
}

function Overlay({ active, moves, panel, text }: KeysProps) {
  const middle = getMiddle(active);
  // The way to a tab beside the active one is below the longer ones, and it
  // starts further from the middle. So no way crosses another one.
  const ways = moves.map(({ keys, box, near }) => {
    const end = getMiddle(box);
    const start = middle + Math.sign(end - middle) * (near ? 9 : 3);
    const lane = active.top - (near ? 18 : 44);
    return {
      name: keys.join(", "),
      points: [
        { x: start, y: active.top - SPACE },
        { x: start, y: lane },
        { x: end, y: lane },
        { x: end, y: active.top - SPACE },
      ],
      label: { x: (start + end) / 2, y: lane },
    };
  });
  // The label of the Tab key is on the side with more room in the panel.
  const isPastMiddle = middle > getMiddle(panel) + 1;
  return (
    <>
      <Lines>
        {/* In the tab, because its corners curve out into the panel. */}
        <Outline
          box={{
            left: active.left + INSET,
            top: active.top + INSET,
            width: active.width - INSET * 2,
            height: active.height - INSET * 2,
          }}
          radius={4}
        />
        {ways.map(({ name, points }) => (
          <Arrow key={name} points={points} />
        ))}
        <Arrow
          points={[
            { x: middle, y: active.bottom + SPACE },
            { x: middle, y: text.top - SPACE },
          ]}
        />
      </Lines>
      {ways.map(({ name, label }) => (
        <Tag key={name} {...label}>
          {name}
        </Tag>
      ))}
      <Tag
        x={middle + (isPastMiddle ? -SPACE : SPACE)}
        y={(active.bottom + text.top) / 2}
        anchor={isPastMiddle ? "end" : "start"}
        surface={false}
      >
        Tab
      </Tag>
    </>
  );
}
