/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { CopyButton } from "@ariakit/ui/components/copy-button.ariakit.react";
import { useRef, useState } from "react";
import { Choice } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Hatch, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

type Label = "Copy" | "Copy link";

/** Returns the font size of the page in pixels. */
function getRem(stage: HTMLElement) {
  const { fontSize } = getComputedStyle(stage.ownerDocument.documentElement);
  return Number.parseFloat(fontSize);
}

export default function CopyButtonWidthDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<Label>("Copy link");
  const width = useWidth(stageRef, 702);
  // The button grows with the font of the page.
  const rem = useMeasure(stageRef, getRem) ?? 16;
  // Each half step makes the button about 3.8rem wider. The rest is some room
  // beside it.
  const steps = Math.floor(width / (4.25 * rem));
  // The width can be 0 for a moment while the window gets smaller.
  const scale = Math.max(1, Math.min(4, steps / 2));

  const drawing = useMeasure(stageRef, (stage) => {
    const button = stage.querySelector("button");
    const icon = button?.querySelector(".ui-slot-frame-slot");
    const texts = button?.querySelectorAll(".ui-slot-frame-text--stack > *");
    if (!button || !icon || !texts) return null;
    const box = getBox(button, stage);
    // In dark mode and with forced colors, the edge of the button is a border,
    // which is not a part of the space at the end of the text.
    const edge = Number.parseFloat(getComputedStyle(button).borderRightWidth);
    const inner = box.right - (edge || 0) * scale;
    const origin = stage.getBoundingClientRect();
    const start = getBox(icon, stage).right;
    const places = Array.from(texts, (element): TextPlace => {
      // The element is as wide as the longest text, so read the text itself.
      const range = document.createRange();
      range.selectNodeContents(element);
      const rect = range.getBoundingClientRect();
      const left = rect.left - origin.left;
      const right = rect.right - origin.left;
      return {
        text: element.textContent ?? "",
        left,
        right,
        before: (left - start) / scale,
        after: (inner - right) / scale,
      };
    });
    const index = Array.from(texts).findIndex(
      (element) => element.getAttribute("data-show") === "true",
    );
    const shown = places[index];
    const hidden = places[1 - index];
    if (!shown || !hidden) return null;
    return {
      button: box,
      // The next render can have another zoom than the measured button.
      width: box.width / scale,
      start,
      end: inner,
      shown,
      hidden,
    };
  });

  return (
    <Drawing label="A copy button and its two texts, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={drawing && <Overlay {...drawing} />}>
          <div
            className="grid place-items-center overflow-clip"
            style={{ height: `${2.5 * scale + 7}rem` }}
          >
            <div style={{ transform: `scale(${scale})` }}>
              <CopyButton
                value="https://ariakit.com"
                // More time to look at the values than a page needs.
                feedbackDuration={5000}
                // The default text makes the button too wide for a phone with a
                // larger font.
                failedLabel="Failed"
                $border
              >
                {label}
              </CopyButton>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-start sm:grid-cols-[auto_minmax(0,1fr)]">
        <Choice
          label="Text of the button"
          value={label}
          options={[
            { value: "Copy link", label: "Copy link" },
            { value: "Copy", label: "Copy" },
          ]}
          onChange={setLabel}
        />
        <DrawingStatus lines={3}>
          {drawing && <Result {...drawing} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface TextPlace {
  text: string;
  left: number;
  right: number;
  /** The space between the icon and the text, in pixels before the zoom. */
  before: number;
  /** The space after the text, in pixels before the zoom. */
  after: number;
}

interface PlaceProps {
  button: Box;
  /** The width of the button, in pixels before the zoom. */
  width: number;
  /** Where the icon ends. */
  start: number;
  /** Where the space after the text ends. */
  end: number;
  shown: TextPlace;
  hidden: TextPlace;
}

function Result({ width, shown, hidden }: PlaceProps) {
  const buttonWidth = <Ink tone="guide">{round(width)}px</Ink>;
  if (shown.after <= hidden.after) {
    return (
      <>
        “{shown.text}” is the longer text, so it sets the width of the button,{" "}
        {buttonWidth}.
      </>
    );
  }
  return (
    <>
      “{shown.text}” is shorter, so the space before it is{" "}
      <Ink tone="space">{round(shown.before / hidden.before)}</Ink> times as
      wide, and the space after it is{" "}
      <Ink tone="space">{round(shown.after / hidden.after)}</Ink> times as wide.
      The button is still {buttonWidth} wide.
    </>
  );
}

function Overlay({ button, width, start, end, shown, hidden }: PlaceProps) {
  const { top, bottom, height } = button;
  const at = bottom + 18;
  return (
    <>
      <Lines>
        <Span from={button.left} to={button.right} at={top - 18} tone="guide" />
        <Hatch box={{ left: start, top, width: shown.left - start, height }} />
        <Hatch
          box={{ left: shown.right, top, width: end - shown.right, height }}
        />
        <Outline
          box={{
            left: hidden.left,
            top: top + height * 0.2,
            width: hidden.right - hidden.left,
            height: height * 0.6,
          }}
          tone="quiet"
          dashed
        />
      </Lines>
      <Tag x={(button.left + button.right) / 2} y={top - 18} tone="guide">
        {round(width)}
      </Tag>
      <Tag x={(start + shown.left) / 2} y={at}>
        {round(shown.before)}
      </Tag>
      <Tag x={(shown.right + end) / 2} y={at}>
        {round(shown.after)}
      </Tag>
      {/* The name of the dashed box, which is over the middle of this tag. */}
      <Tag x={(hidden.left + hidden.right) / 2} y={at} tone="quiet">
        {hidden.text}
      </Tag>
    </>
  );
}
