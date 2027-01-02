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
  checkbox,
  checkboxField,
  checkboxGroup,
  checkboxGroupLabel,
} from "@ariakit/ui/styles/checkbox";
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
import { useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const options = ["Comments", "Mentions", "New followers"];

const results = {
  label: "People hear what the checkbox is about.",
  noLabel: "Without the label, people hear the checkbox, but not what it does.",
};

export default function GroupNameDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  // The line stays on the last checkbox while the focus is somewhere else.
  const [current, setCurrent] = useState(0);
  const lines = useMeasure(stageRef, (stage) => {
    const group = stage.querySelector("[role=group]");
    const checkbox = stage.querySelectorAll("input")[current];
    if (!group || !checkbox) return null;
    return { group: readHeard(group), checkbox: readHeard(checkbox) };
  });
  return (
    <Drawing label="What a screen reader reads for a group and a checkbox in it">
      <DrawingBox>
        <Stage ref={stageRef}>
          <div className="flex justify-center px-4 py-8">
            <ak.Group {...checkboxGroup.jsx()}>
              {/* Without the label, its place stays empty. */}
              <div className="min-h-lh">
                {hasLabel && (
                  <ak.GroupLabel {...checkboxGroupLabel.jsx()}>
                    Email me about
                  </ak.GroupLabel>
                )}
              </div>
              {options.map((option, index) => (
                <label key={option} {...checkboxField.jsx()}>
                  <ak.Checkbox
                    defaultChecked={!index}
                    onFocus={() => setCurrent(index)}
                    {...checkbox.jsx()}
                  />{" "}
                  {option}
                </label>
              ))}
            </ak.Group>
          </div>
        </Stage>
        <HeardBar>
          <HeardLine
            heard={lines?.group}
            longest={{ name: "Email me about", role: "group", states: [] }}
            quiet
          />
          <HeardLine
            heard={lines?.checkbox}
            longest={{
              name: "New followers",
              role: "checkbox",
              states: ["not checked"],
            }}
          />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <Switch label="GroupLabel" checked={hasLabel} onChange={setHasLabel} />
        <DrawingStatus texts={Object.values(results)}>
          {hasLabel ? results.label : results.noLabel}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
