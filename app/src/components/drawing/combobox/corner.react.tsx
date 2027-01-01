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
import { comboboxPopover } from "@ariakit/ui/styles/combobox";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Corner, Hatch, Ink, Lines, Tag } from "../marks.react.tsx";
import { getBox, getRadius, round, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const SCALE = 5;
const LEFT = 64;
const TOP = 56;

export default function CornerDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [padding, setPadding] = useState(1);

  const drawing = useMeasure(stageRef, (stage) => {
    const popup = stage.querySelector("[role=listbox]");
    const option = stage.querySelector("[role=option]");
    if (!popup) return null;
    if (!option) return null;
    return {
      popup: getBox(popup, stage),
      popupRadius: getRadius(popup),
      option: getBox(option, stage),
      optionRadius: getRadius(option),
    };
  });

  const { popup, option, popupRadius = 0, optionRadius = 0 } = drawing ?? {};
  const space = popup && option ? round((option.left - popup.left) / SCALE) : 0;

  const overlay = popup && option && (
    <>
      <Lines>
        <Hatch box={{ ...popup, width: option.left - popup.left }} />
        <Hatch
          box={{
            ...popup,
            left: option.left,
            height: option.top - popup.top,
          }}
        />
        <Corner box={popup} radius={popupRadius * SCALE} side="top" />
        <Corner
          box={option}
          radius={optionRadius * SCALE}
          side="left"
          tone="space"
        />
      </Lines>
      <Tag
        x={popup.left + popupRadius * SCALE + 8}
        y={popup.top - 16}
        tone="guide"
        anchor="start"
      >
        popup {round(popupRadius)}
      </Tag>
      <Tag
        x={option.left + optionRadius * SCALE + 10}
        y={option.top + optionRadius * SCALE}
        anchor="start"
      >
        option {round(optionRadius)}
      </Tag>
    </>
  );

  return (
    <Drawing label="The corner of the popup, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            aria-hidden
            inert
            className="h-72"
            style={{ paddingTop: TOP, paddingLeft: LEFT }}
          >
            <div
              className="w-80 origin-top-left"
              style={{ transform: `scale(${SCALE})` }}
            >
              <ak.ComboboxProvider>
                <ak.ComboboxList
                  alwaysVisible
                  // The styles of a popup show it only while it is open.
                  data-open=""
                  {...comboboxPopover.jsx({ $p: padding })}
                >
                  <ComboboxItem value="" $highlighted>
                    {" "}
                  </ComboboxItem>
                  <ComboboxItem value="Porto" />
                </ak.ComboboxList>
              </ak.ComboboxProvider>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Padding of the popup"
          min={0}
          max={3}
          step={0.5}
          value={padding}
          format={(value) => `$p={${value}}`}
          onChange={setPadding}
        />
        <p role="status" className="font-mono text-xs tabular-nums">
          <Ink tone="space">{round(optionRadius)}px option</Ink> + {space}px
          around it = <Ink tone="guide">{round(popupRadius)}px popup</Ink>
        </p>
      </DrawingControls>
    </Drawing>
  );
}
