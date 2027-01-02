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
import { button } from "@ariakit/ui/styles/button";
import { frame } from "@ariakit/ui/styles/frame";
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
import { Lines, Outline } from "../marks.react.tsx";
import { useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const names = ["Undo", "Redo", "Bold", "Italic", "Link"];

/** The items that turn something on and off. */
const toggles = new Set(["Bold", "Italic"]);

/** The longest lines of the screen reader, which wrap on a narrow screen. */
const longest = {
  around: { name: "Text editing", role: "toolbar", states: [] },
  item: { name: "Italic", role: "toggle button", states: ["not pressed"] },
};

function getItemId(name: string) {
  return `toolbar-drawing-${name}`;
}

export default function ToolbarKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const [hasPressed, setHasPressed] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [pressedNames, setPressedNames] = useState(["Bold"]);
  // From the middle, each key goes to another item.
  const store = ak.useToolbarStore({ defaultActiveId: getItemId("Bold") });

  const drawing = useMeasure(stageRef, (stage) => {
    const toolbar = stage.querySelector("[role=toolbar]");
    const active = store.item(store.getState().activeId)?.element;
    const keys = readKeyMoves({ store, stage, orientation: "horizontal" });
    if (!toolbar || !active || !keys) return null;
    return { keys, heardToolbar: readHeard(toolbar), heard: readHeard(active) };
  });

  const toggle = (name: string) => {
    setPressedNames((names) =>
      names.includes(name)
        ? names.filter((other) => other !== name)
        : [...names, name],
    );
  };

  return (
    <Drawing label="Where each key goes from a toolbar item, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={
            drawing && (
              <>
                <Lines>
                  <Outline box={drawing.keys.active} radius={6} />
                </Lines>
                <KeyArrows {...drawing.keys} />
              </>
            )
          }
        >
          <div className="@container">
            <div className="flex justify-center px-2 pt-20 pb-10">
              <ak.Toolbar
                store={store}
                aria-label={hasLabel ? "Text editing" : undefined}
                {...frame.jsx({
                  $lighten: true,
                  $rounded: "xl",
                  $border: true,
                  $p: 1,
                  $gap: true,
                  className: "flex w-full max-w-90",
                })}
              >
                {names.map((name) => {
                  const isToggle = toggles.has(name);
                  const pressed = pressedNames.includes(name);
                  return (
                    <ak.ToolbarItem
                      key={name}
                      id={getItemId(name)}
                      disabled={disabled && name === "Redo"}
                      aria-pressed={
                        isToggle && hasPressed ? pressed : undefined
                      }
                      // It looks the same without `aria-pressed`, which only a
                      // screen reader misses.
                      data-selected={isToggle ? pressed : undefined}
                      onClick={() => isToggle && toggle(name)}
                      // The names also fit on a phone with a larger font.
                      {...button.jsx({
                        $size: "sm",
                        $px: "none",
                        $selectedInvert: true,
                        // Equal widths leave room for the labels of the keys.
                        className: "flex-1 text-[min(0.875rem,4.5cqw)]",
                      })}
                    >
                      {name}
                    </ak.ToolbarItem>
                  );
                })}
              </ak.Toolbar>
            </div>
          </div>
        </Stage>
        <HeardBar>
          <HeardLine
            heard={drawing?.heardToolbar}
            longest={longest.around}
            quiet
          />
          <HeardLine heard={drawing?.heard} longest={longest.item} />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Switch
            label="aria-label"
            checked={hasLabel}
            onChange={setHasLabel}
          />
          <Switch
            label="aria-pressed"
            checked={hasPressed}
            onChange={setHasPressed}
          />
          <Switch label="disabled" checked={disabled} onChange={setDisabled} />
        </div>
        <DrawingStatus>
          {drawing && <KeyCaption {...drawing.keys} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
