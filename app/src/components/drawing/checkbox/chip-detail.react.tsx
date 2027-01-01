/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardLabel,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { useRef, useState } from "react";
import { Choice, Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

type Off = "box" | "hidden" | "centered";

export default function ChipDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [checked, setChecked] = useState(false);
  const [off, setOff] = useState<Off>("centered");
  const width = useWidth(stageRef, 702);
  // The chip gets wider with the font size of the page.
  const scale = width < 560 ? 2 : 4;

  const drawing = useMeasure(stageRef, (stage) => {
    const chip = stage.querySelector<HTMLElement>(".ui-choice-card");
    const check = stage.querySelector<HTMLElement>(".ui-choice-card-check");
    const label = stage.querySelector(".ui-control-label");
    const text = label?.firstChild;
    if (!chip || !check || !text) return null;
    const box = getBox(chip, stage);
    // The check scales away in its place, so read the place without transforms.
    const left = box.left + (check.offsetLeft + chip.clientLeft) * scale;
    const top = box.top + (check.offsetTop + chip.clientTop) * scale;
    const range = document.createRange();
    range.selectNodeContents(text);
    const origin = stage.getBoundingClientRect();
    const rect = range.getBoundingClientRect();
    return {
      chip: box,
      check: {
        left,
        top,
        width: check.offsetWidth * scale,
        height: check.offsetHeight * scale,
      },
      text: {
        left: rect.left - origin.left,
        right: rect.right - origin.left,
      },
    };
  });

  const chipCenter = drawing && (drawing.chip.left + drawing.chip.right) / 2;
  const textCenter = drawing && (drawing.text.left + drawing.text.right) / 2;
  const shift = round(((textCenter ?? 0) - (chipCenter ?? 0)) / scale);
  const overlay = drawing && chipCenter != null && textCenter != null && (
    <>
      <Lines>
        <Span
          from={drawing.chip.left}
          to={drawing.chip.right}
          at={drawing.chip.top - 20}
          tone="guide"
        />
        <Outline
          box={drawing.check}
          tone="quiet"
          dashed
          radius={drawing.check.width / 2}
        />
        <Guide
          x={chipCenter}
          dashed
          from={drawing.chip.top}
          to={drawing.chip.bottom + 28}
        />
        <Guide
          x={textCenter}
          tone="space"
          from={drawing.chip.top}
          to={drawing.chip.bottom + 28}
        />
        <Span from={chipCenter} to={textCenter} at={drawing.chip.bottom + 20} />
      </Lines>
      <Tag x={chipCenter} y={drawing.chip.top - 20} tone="guide">
        {round(drawing.chip.width / scale)}
      </Tag>
      <Tag
        x={Math.max(chipCenter, textCenter) + 8}
        y={drawing.chip.bottom + 20}
        anchor="start"
      >
        label {shift}
      </Tag>
      <Tag
        x={chipCenter - 8}
        y={drawing.chip.bottom + 20}
        tone="guide"
        anchor="end"
      >
        center
      </Tag>
    </>
  );
  return (
    <Drawing label="A chip that hides its check, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            className="grid place-items-center"
            style={{ height: `${2.625 * scale + 7}rem` }}
          >
            <div style={{ transform: `scale(${scale})` }}>
              <CheckboxCard
                checked={checked}
                onChange={(event) => setChecked(event.currentTarget.checked)}
                $rounded="full"
                $size="sm"
              >
                <CheckboxCardCheck $off={off} />
                <CheckboxCardLabel>Design</CheckboxCardLabel>
              </CheckboxCard>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-center sm:grid-cols-[minmax(0,1fr)_auto]">
        <Switch label="Checked" checked={checked} onChange={setChecked} />
        <Choice
          label="Without a check"
          value={off}
          options={[
            { value: "centered", label: "Centered" },
            { value: "hidden", label: "Hidden" },
            { value: "box", label: "Empty box" },
          ]}
          onChange={setOff}
        />
        <DrawingStatus className="sm:col-span-full">
          {drawing && (
            <Result
              checked={checked}
              off={off}
              width={round(drawing.chip.width / scale)}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultProps {
  checked: boolean;
  off: Off;
  width: number;
}

function Result({ checked, off, width }: ResultProps) {
  const getState = () => {
    if (checked) {
      return "The check is in its place, and the label is beside it.";
    }
    if (off === "box") return "An empty box shows the place of the check.";
    if (off === "hidden") {
      return "The place of the check is empty, so the label isn’t in the center.";
    }
    return "The place of the check is empty, and the label moves to the center.";
  };
  return (
    <>
      {getState()} The chip is <Ink tone="guide">{width}px</Ink> wide, checked
      or not.
    </>
  );
}
