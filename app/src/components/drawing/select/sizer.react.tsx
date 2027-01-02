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
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxSelect,
  ComboboxSelectSizer,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { comboboxPopover } from "@ariakit/ui/styles/combobox";
import { IconFilter2 } from "@tabler/icons-react";
import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Choice, Switch } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Hidden, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, px, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const LONGEST = "Any difficulty";

const options = [
  { name: "Easy", trails: 2 },
  { name: "Moderate", trails: 1 },
  { name: "Hard", trails: 2 },
];

type Value = "none" | "one" | "two";

const values: { value: Value; label: string; text: string }[] = [
  { value: "none", label: "None", text: LONGEST },
  { value: "one", label: "Easy", text: "Easy" },
  { value: "two", label: "Two", text: "2 difficulties" },
];

const selectedValues: Record<Value, string[]> = {
  none: [],
  one: ["Easy"],
  two: ["Easy", "Moderate"],
};

export default function SizerFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState<Value>("one");
  const [sizer, setSizer] = useState(true);
  const text = values.find((item) => item.value === value)?.text;

  const drawing = useMeasure(stageRef, (stage) => {
    const select = stage.querySelector("[role=combobox]");
    const list = stage.querySelector("[role=listbox]");
    const longest = stage.querySelector("[data-longest]");
    if (!select) return null;
    if (!list) return null;
    if (!longest) return null;
    return {
      select: getBox(select, stage),
      list: getBox(list, stage),
      longest: getBox(longest, stage).width,
      overhang: -Number.parseFloat(getComputedStyle(list).marginLeft) || 0,
    };
  });

  const { select, list, longest = 0, overhang = 0 } = drawing ?? {};
  // Where the popup starts when it has room for the longest text.
  const start = list ? list.right - longest - overhang * 2 : 0;
  const shorter = select ? Math.round(longest - select.width) : 0;
  const moved = list ? Math.round(list.left - start) : 0;

  const getStatus = () => {
    if (!shorter) {
      return "This is the longest text of the button, and the popup is as wide as that.";
    }
    if (moved > 0) {
      return `The button is ${shorter}px shorter, and the popup followed it. Its options moved ${moved}px.`;
    }
    return `The button is ${shorter}px shorter, and the popup stays as it is.`;
  };

  const overlay = select && list && (
    <>
      <Lines>
        <Span from={select.left} to={select.right} at={select.top - 16} />
        <Span
          tone="guide"
          from={select.right - longest}
          to={select.right}
          at={list.bottom + 20}
        />
        {moved > 0 && <Hidden box={{ ...list, left: start, width: moved }} />}
      </Lines>
      <Tag x={select.right} y={select.top - 32} anchor="end">
        button {px(select.width)}
      </Tag>
      <Tag x={select.right} y={list.bottom + 36} tone="guide" anchor="end">
        longest text {px(longest)}
      </Tag>
    </>
  );

  // The drawing places the popup itself, so it also gives it the sizes that
  // Ariakit sets on a real one. The margin does what `shift="content"` does for
  // a select without a border.
  const style: CSSProperties & Record<`--${string}`, string> = {
    "--popover-anchor-width": `${select?.width ?? 0}px`,
    "--popover-available-width": "100vw",
    marginInline:
      "calc((var(--ak-frame-padding) + var(--ak-frame-border)) * -1)",
  };

  return (
    <Drawing label="The width of the button and of its popup">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            aria-hidden
            inert
            className="flex justify-center px-6 pt-16 pb-16 text-lg"
          >
            <ak.ComboboxProvider selectedValue={selectedValues[value]}>
              {/* Both end at the same edge, as in a toolbar. */}
              <div className="grid w-52 justify-items-end gap-2">
                <ComboboxSelect
                  icon={<IconFilter2 aria-hidden />}
                  displayValue={text}
                  $lightnessOffset
                  $layer
                />
                <ak.ComboboxList
                  alwaysVisible
                  // The styles of a popup show it only while it is open, and
                  // they put it over the marks.
                  data-open=""
                  {...comboboxPopover.jsx({ className: "z-auto", style })}
                >
                  {sizer && (
                    <ComboboxSelectSizer icon={<IconFilter2 aria-hidden />}>
                      {LONGEST}
                    </ComboboxSelectSizer>
                  )}
                  {options.map(({ name, trails }) => (
                    <ComboboxItem key={name} value={name} checkmark="before">
                      <ComboboxItemLabel $grow>{name}</ComboboxItemLabel>
                      <ComboboxItemSlot
                        $kind="text"
                        $ink={60}
                        className="tabular-nums"
                      >
                        {trails}
                      </ComboboxItemSlot>
                    </ComboboxItem>
                  ))}
                </ak.ComboboxList>
              </div>
              {/* Only its width counts, for the line below the popup. */}
              <ComboboxSelectSizer
                data-longest
                icon={<IconFilter2 aria-hidden />}
                className="absolute w-max"
              >
                {LONGEST}
              </ComboboxSelectSizer>
            </ak.ComboboxProvider>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Choice
            label="Chosen difficulties"
            value={value}
            options={values}
            onChange={setValue}
          />
          <Switch label="Sizer" checked={sizer} onChange={setSizer} />
        </div>
        <p role="status" className="ak-ink-80 min-h-[2lh] text-sm">
          {getStatus()}
        </p>
      </DrawingControls>
    </Drawing>
  );
}
