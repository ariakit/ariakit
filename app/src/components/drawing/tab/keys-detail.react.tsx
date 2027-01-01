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
import { HeardText } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { KeyArrows, KeyCaption, readKeyMoves } from "../key-arrows.react.tsx";
import type { KeyMoves } from "../key-arrows.react.tsx";
import { Arrow, Lines, Outline, Tag } from "../marks.react.tsx";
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

/** The space between the arrow of the Tab key and the parts at its ends. */
const SPACE = 4;

/** The space between the edge of a tab and the mark in it. */
const INSET = 5;

interface KeysProps extends KeyMoves {
  panel: Box;
  /** The text in the panel, where the arrow of the Tab key ends. */
  text: Box;
}

function getTabId(name: string) {
  return `tab-drawing-${name}`;
}

export default function TabKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const [disabled, setDisabled] = useState(false);
  // From the middle, each key goes to another tab.
  const store = ak.useTabStore({ defaultSelectedId: getTabId("Bread") });

  const drawing = useMeasure(stageRef, (stage) => {
    const moves = readKeyMoves({ store, stage, orientation: "horizontal" });
    const active = store.item(store.getState().activeId)?.element;
    const list = stage.querySelector("[role=tablist]");
    const panel = stage.querySelector("[role=tabpanel]:not([hidden])");
    const text = panel?.querySelector("[data-part=text]");
    if (!moves || !active || !list || !panel || !text) return null;
    const inPanel = panel === stage.ownerDocument.activeElement;
    const keys: KeysProps = {
      ...moves,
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
        <DrawingStatus>
          {drawing && (
            <KeyCaption
              {...drawing.keys}
              others={[{ keys: ["Tab"], name: "the panel" }]}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

function getMiddle(box: Box) {
  return (box.left + box.right) / 2;
}

function Overlay({ panel, text, ...moves }: KeysProps) {
  const { active } = moves;
  const middle = getMiddle(active);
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
        <Arrow
          points={[
            { x: middle, y: active.bottom + SPACE },
            { x: middle, y: text.top - SPACE },
          ]}
        />
      </Lines>
      <KeyArrows {...moves} />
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
