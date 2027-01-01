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
  radio,
  radioField,
  radioGroup,
  radioGroupLabel,
} from "@ariakit/ui/styles/radio";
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

const fruits = ["Apple", "Orange", "Cherry", "Grape", "Mango"];

/** The longest lines of the screen reader, which wrap on a phone. */
const longest = {
  around: { name: "Favorite fruit", role: "radio group", states: [] },
  item: {
    name: "Grape",
    role: "radio button",
    states: ["checked", "unavailable", "4 of 5"],
  },
};

export default function RadioKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const [disabled, setDisabled] = useState(false);
  // From the middle, each key goes to another radio.
  const store = ak.useRadioStore({ defaultValue: "Cherry" });
  // Without its component, the same text names nothing.
  const Label = hasLabel ? ak.RadioGroupLabel : "div";

  const drawing = useMeasure(stageRef, (stage) => {
    const group = stage.querySelector("[role=radiogroup]");
    const active = store.item(store.getState().activeId)?.element;
    const keys = readKeyMoves({
      store,
      stage,
      orientation: "vertical",
      getPart: (item) => item.closest("label"),
    });
    if (!group || !active || !keys) return null;
    return { keys, heardGroup: readHeard(group), heard: readHeard(active) };
  });

  return (
    <Drawing label="Where each key goes from a radio, and what a screen reader reads">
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
          {/* Room for the arrows beside the group. */}
          <div className="flex justify-center py-8 pe-32 ps-3">
            <ak.RadioGroup store={store} {...radioGroup.jsx()}>
              <Label {...radioGroupLabel.jsx()}>Favorite fruit</Label>
              {fruits.map((fruit) => (
                <label
                  key={fruit}
                  // Room for the outline around the focus ring of the radio.
                  {...radioField.jsx({ className: "-mx-2 px-2 py-0.5" })}
                >
                  <ak.Radio
                    value={fruit}
                    disabled={disabled && fruit === "Grape"}
                    {...radio.jsx()}
                  />{" "}
                  {fruit}
                </label>
              ))}
            </ak.RadioGroup>
          </div>
        </Stage>
        <HeardBar>
          <HeardLine
            heard={drawing?.heardGroup}
            longest={longest.around}
            quiet
          />
          <HeardLine heard={drawing?.heard} longest={longest.item} />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Switch
            label="RadioGroupLabel"
            checked={hasLabel}
            onChange={setHasLabel}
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
