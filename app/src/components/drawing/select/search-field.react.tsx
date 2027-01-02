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
import { ComboboxItem } from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { comboboxPopover } from "@ariakit/ui/styles/combobox";
import { IconSearch } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Hatch, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, px, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const SCALE = 1.75;

export default function SearchFieldDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [framed, setFramed] = useState(true);

  const drawing = useMeasure(stageRef, (stage) => {
    const popup = stage.querySelector("[role=listbox]");
    const field = stage.querySelector("[data-field]");
    const icon = field?.querySelector("svg");
    const option = stage.querySelector("[role=option]");
    const check = option?.querySelector("svg");
    if (!popup) return null;
    if (!field) return null;
    if (!icon) return null;
    if (!option) return null;
    if (!check) return null;
    return {
      popup: getBox(popup, stage),
      field: getBox(field, stage),
      option: getBox(option, stage),
      icon: getBox(icon, stage).left,
      check: getBox(check, stage).left,
    };
  });

  const { popup, field, option, icon = 0, check = 0 } = drawing ?? {};
  const step = Math.round((check - icon) / SCALE);
  const padding =
    popup && option ? Math.round((option.left - popup.left) / SCALE) : 0;

  const overlay = popup && field && option && (
    <>
      <Lines>
        {framed && (
          <>
            <Hatch
              box={{
                ...popup,
                width: field.left - popup.left,
                height: field.height + (field.top - popup.top) * 2,
              }}
            />
            <Hatch
              box={{
                ...popup,
                left: field.left,
                width: field.width,
                height: field.top - popup.top,
              }}
            />
            <Hatch
              box={{
                ...popup,
                top: field.bottom,
                left: field.left,
                width: field.width,
                height: field.top - popup.top,
              }}
            />
          </>
        )}
        <Guide
          x={check}
          from={step ? option.top - 8 : popup.top - 20}
          to={popup.bottom + 20}
        />
        {step !== 0 && (
          <>
            <Guide
              x={icon}
              tone="space"
              from={popup.top - 20}
              to={option.top - 8}
            />
            <Span from={icon} to={check} at={option.top - 8} />
          </>
        )}
      </Lines>
      <Tag x={check + 8} y={popup.bottom + 14} tone="guide" anchor="start">
        options
      </Tag>
      {step !== 0 && (
        <Tag x={check + 8} y={option.top - 8} anchor="start">
          {px(step)}
        </Tag>
      )}
    </>
  );

  const input = (
    <InputGroup
      data-field
      $cover={!framed}
      $divide={framed ? undefined : "inherit"}
      $border={false}
      $lighten={false}
    >
      <InputSlot $ink={60}>
        <IconSearch aria-hidden />
      </InputSlot>
      <span className="ak-ink-60">Search</span>
    </InputGroup>
  );

  return (
    <Drawing label="The search field and the options below it">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div aria-hidden inert className="h-80 px-4 pt-10">
            <div
              className="mx-auto w-36 origin-top"
              style={{ transform: `scale(${SCALE})` }}
            >
              <ak.ComboboxProvider selectedValue="Lisbon">
                <ak.ComboboxList
                  alwaysVisible
                  // The styles of a popup show it only while it is open, and
                  // they put it over the marks.
                  data-open=""
                  {...comboboxPopover.jsx({
                    className: "z-auto overflow-visible",
                  })}
                >
                  {framed ? (
                    <Frame $cover $p={1} $divide="inherit">
                      {input}
                    </Frame>
                  ) : (
                    input
                  )}
                  <div className="mt-1">
                    {["Lisbon", "Madrid"].map((city) => (
                      <ComboboxItem
                        key={city}
                        value={city}
                        checkmark="before"
                      />
                    ))}
                  </div>
                </ak.ComboboxList>
              </ak.ComboboxProvider>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Switch
          label="Frame around the field"
          checked={framed}
          onChange={setFramed}
        />
        <p role="status" className="ak-ink-80 min-h-[2lh] text-sm">
          {framed
            ? `The frame adds the same ${padding}px as the popup, so the field starts where the options start.`
            : `The field covers the popup by itself, so it starts ${step}px before the options.`}
        </p>
      </DrawingControls>
    </Drawing>
  );
}
