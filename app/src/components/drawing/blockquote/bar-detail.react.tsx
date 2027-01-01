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
  Blockquote,
  BlockquoteCaption,
  BlockquoteFigure,
} from "@ariakit/ui/components/blockquote.ariakit.react";
import { useRef, useState } from "react";
import { Range, Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hatch, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

/** Returns the font size of the page in pixels. */
function getRem(stage: HTMLElement) {
  const { fontSize } = getComputedStyle(stage.ownerDocument.documentElement);
  return Number.parseFloat(fontSize);
}

export default function BlockquoteBarDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [leading, setLeading] = useState(1.5);
  const [marks, setMarks] = useState(false);
  const width = useWidth(stageRef, 702);
  // The quote and its box grow with the font of the page.
  const rem = useMeasure(stageRef, getRem) ?? 16;
  const scale = width < 30 * rem ? 1.5 : 3;

  const drawing = useMeasure(stageRef, (stage) => {
    const quote = stage.querySelector("blockquote");
    const text = quote?.querySelector("p");
    const caption = stage.querySelector("figcaption");
    if (!quote || !text || !caption) return null;
    // The bar is a pseudo-element, so only its computed style has its box.
    const bar = getComputedStyle(quote, "::before");
    return {
      quote: getBox(quote, stage),
      text: getBox(text, stage),
      caption: getBox(caption, stage),
      space: Number.parseFloat(bar.top) || 0,
      height: Number.parseFloat(bar.height) || 0,
    };
  });

  return (
    <Drawing label="The bar beside a quote, enlarged">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <Overlay {...drawing} scale={scale} />}
        >
          {/* The room for the tallest lines, so the controls stay in place. */}
          <div className="grid h-[21rem] place-items-center overflow-clip px-10">
            <div
              style={{
                width: `min(8.5rem, ${100 / scale}%)`,
                transform: `scale(${scale})`,
              }}
            >
              <BlockquoteFigure>
                <Blockquote $leading={leading} $marks={marks}>
                  <p>Say one thing at a time.</p>
                </Blockquote>
                <BlockquoteCaption>Mira Okafor</BlockquoteCaption>
              </BlockquoteFigure>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Line height"
          min={1.2}
          max={2}
          step={0.1}
          value={leading}
          format={(value) => value.toFixed(1)}
          onChange={setLeading}
        />
        <Switch label="Quotation marks" checked={marks} onChange={setMarks} />
        <DrawingStatus className="sm:col-span-full">
          {drawing && (
            <>
              The bar is <Ink tone="guide">{round(drawing.height)}px</Ink> tall.
              It leaves out <Ink tone="space">{round(drawing.space)}px</Ink>{" "}
              above the first line and below the last one.
              {marks &&
                " The first mark hangs before the text, so the text stays in its place."}
            </>
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface OverlayProps {
  quote: Box;
  text: Box;
  caption: Box;
  /** The space above and below the bar, in pixels before the zoom. */
  space: number;
  /** The height of the bar, in pixels before the zoom. */
  height: number;
  scale: number;
}

function Overlay(props: OverlayProps) {
  const { quote, text, caption, space, height, scale } = props;
  const barTop = quote.top + space * scale;
  const barBottom = barTop + height * scale;
  const area = { left: quote.left, width: quote.width };
  return (
    <>
      <Lines>
        <Hatch box={{ ...area, top: quote.top, height: barTop - quote.top }} />
        <Hatch
          box={{ ...area, top: barBottom, height: quote.bottom - barBottom }}
        />
        <Guide x={text.left} from={quote.top} to={caption.bottom} dashed />
        <Span
          vertical
          from={barTop}
          to={barBottom}
          at={quote.left - 20}
          tone="guide"
        />
      </Lines>
      <Tag x={quote.left - 20} y={(barTop + barBottom) / 2} tone="guide">
        {round(height)}
      </Tag>
      <Tag x={quote.right + 4} y={(quote.top + barTop) / 2} anchor="start">
        {round(space)}
      </Tag>
      <Tag
        x={quote.right + 4}
        y={(barBottom + quote.bottom) / 2}
        anchor="start"
      >
        {round(space)}
      </Tag>
    </>
  );
}
