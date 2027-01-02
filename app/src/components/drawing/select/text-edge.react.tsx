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
  ComboboxItem,
  ComboboxSelect,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { comboboxPopover } from "@ariakit/ui/styles/combobox";
import { IconMapPin } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Choice, Switch } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, px, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const SCALE = 1.5;

const cities = ["Lisbon", "Madrid", "Oslo"];

type Checkmark = "before" | "after";

const checkmarks: { value: Checkmark; label: string }[] = [
  { value: "before", label: "Check before" },
  { value: "after", label: "Check after" },
];

export default function TextEdgeDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [icon, setIcon] = useState(false);
  const [checkmark, setCheckmark] = useState<Checkmark>("after");

  const drawing = useMeasure(stageRef, (stage) => {
    const select = stage.querySelector("[role=combobox]");
    const list = stage.querySelector("[role=listbox]");
    const value = select?.querySelector(".ui-control-label");
    const option = list?.querySelector(".ui-control-label");
    const chevron = select?.querySelector(".ui-combobox-select-arrow svg");
    if (!select) return null;
    if (!list) return null;
    if (!value) return null;
    if (!option) return null;
    if (!chevron) return null;
    const selectBox = getBox(select, stage);
    const listBox = getBox(list, stage);
    const chevronBox = getBox(chevron, stage);
    return {
      top: selectBox.top,
      gap: (selectBox.bottom + listBox.top) / 2,
      bottom: listBox.bottom,
      value: getBox(value, stage).left,
      option: getBox(option, stage).left,
      chevron: chevronBox.left + chevronBox.width / 2,
    };
  });

  // In pixels of the page.
  const step = drawing
    ? Math.round((drawing.option - drawing.value) / SCALE)
    : 0;

  const getStatus = () => {
    if (step < 0) {
      return "The icon moves the value, and the options stay behind. Put the checkmark before them.";
    }
    if (step > 0) {
      return "The checkmark moves the options away from the value. Put it after them.";
    }
    if (checkmark === "after") {
      return "The options start below the value, and the checkmark is below the chevron.";
    }
    return "The options start below the value, and the checkmark is below the icon.";
  };

  const overlay = drawing && (
    <>
      <Lines>
        <Guide
          x={drawing.value}
          from={drawing.top - 20}
          to={step ? drawing.gap : drawing.bottom + 20}
        />
        {step !== 0 && (
          <>
            <Guide
              x={drawing.option}
              tone="space"
              from={drawing.gap}
              to={drawing.bottom + 20}
            />
            <Span from={drawing.value} to={drawing.option} at={drawing.gap} />
          </>
        )}
        {checkmark === "after" && (
          <Guide
            x={drawing.chevron}
            from={drawing.top - 20}
            to={drawing.bottom + 20}
          />
        )}
      </Lines>
      <Tag
        x={drawing.value + 8}
        y={drawing.top - 16}
        tone="guide"
        anchor="start"
      >
        value
      </Tag>
      {checkmark === "after" && (
        <Tag
          x={drawing.chevron + 8}
          y={drawing.top - 16}
          tone="guide"
          anchor="start"
        >
          chevron
        </Tag>
      )}
      {step !== 0 && (
        <Tag
          x={Math.max(drawing.value, drawing.option) + 8}
          y={drawing.gap}
          anchor="start"
        >
          {px(Math.abs(step))}
        </Tag>
      )}
    </>
  );

  return (
    <Drawing label="Where the value and the options start">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div aria-hidden inert className="h-88 px-4 pt-12">
            <div
              className="mx-auto w-40 origin-top"
              style={{ transform: `scale(${SCALE})` }}
            >
              <ak.ComboboxProvider selectedValue="Lisbon">
                <ComboboxSelect
                  $kind="field"
                  icon={icon && <IconMapPin aria-hidden />}
                  className="mb-3 w-full"
                />
                <ak.ComboboxList
                  alwaysVisible
                  // The styles of a popup show it only while it is open, and
                  // they put it over the marks. The margin does what
                  // `shift="content"` does for a real popup of a select with a
                  // border.
                  data-open=""
                  {...comboboxPopover.jsx({
                    className:
                      "z-auto mx-[calc(1px-var(--ak-frame-padding)-var(--ak-frame-border))]",
                  })}
                >
                  {cities.map((city) => (
                    <ComboboxItem
                      key={city}
                      value={city}
                      checkmark={checkmark}
                    />
                  ))}
                </ak.ComboboxList>
              </ak.ComboboxProvider>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Switch
            label="Icon in the button"
            checked={icon}
            onChange={setIcon}
          />
          <Choice
            label="Place of the checkmark"
            value={checkmark}
            options={checkmarks}
            onChange={setCheckmark}
          />
        </div>
        <p role="status" className="ak-ink-80 min-h-[2lh] text-sm">
          {getStatus()}
        </p>
      </DrawingControls>
    </Drawing>
  );
}
