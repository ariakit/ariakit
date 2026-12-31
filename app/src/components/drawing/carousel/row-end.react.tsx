/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Carousel,
  CarouselScroller,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Hatch, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, px, useMeasure, useWidth } from "../measure.ts";
import { Parts } from "../parts.react.tsx";
import { Stage } from "../stage.react.tsx";
import { chips, getScroller, hasButtons } from "./row.react.tsx";

type Part = "button" | "target" | "fade" | "bleed";

const SCALE = 3;
const ROW_WIDTH = 420;
const MAX_SCROLL = 80;
// Nothing in the row takes the Tab key, because the focus would go out of
// sight. Most of the row is outside of the drawing, and in a scaled row, Chrome
// and Firefox scroll a focused chip by a wrong distance. The slider scrolls the
// row.
const noTab = { tabIndex: -1 };
const TOP = 56;

const parts: { id: Part; name: string; text: string }[] = [
  {
    id: "button",
    name: "Button",
    text: "Grows in over the first 32px of the scroll. It follows your hand, not a timer, so it never pops up. Touch screens leave it out.",
  },
  {
    id: "target",
    name: "Target",
    text: "Takes presses over the full height of the row and 8px at each side. A near miss still scrolls, and doesn’t pick a chip.",
  },
  {
    id: "fade",
    name: "Fade",
    text: "Starts where the button’s space ends. Once both are fully grown, the content behind the button is gone.",
  },
  {
    id: "bleed",
    name: "Bleed",
    text: "The row reaches 4px past its place and pads the same 4px back. Focus rings fit there, and the chips stay in line.",
  },
];

export default function RowEndDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<Part>("fade");
  const [selected, setSelected] = useState("Engineering");
  const width = useWidth(stageRef, 702);

  const drawing = useMeasure(stageRef, (stage) => {
    const scroller = getScroller(stage);
    const area = stage.querySelector(".ui-carousel-button-area");
    const button = area?.querySelector("button");
    if (!scroller) return null;
    const style = getComputedStyle(scroller);
    const root = getComputedStyle(scroller.parentElement ?? scroller);
    const read = (name: string) =>
      (Number.parseFloat(style.getPropertyValue(name)) || 0) * SCALE;
    return {
      scroll: scroller.scrollLeft,
      buttons: hasButtons(scroller),
      view: getBox(scroller, stage),
      area: area ? getBox(area, stage) : null,
      button: button ? getBox(button, stage) : null,
      bleed: read("--carousel-overhang"),
      space: read("--carousel-button-space"),
      padding:
        (Number.parseFloat(
          root.getPropertyValue("--carousel-button-padding"),
        ) || 0) * SCALE,
      fade: read("--carousel-fade-size"),
      // How far the fade grew, from 0 to 1. The browser animates it.
      amount: Number(style.getPropertyValue("--carousel-start")) || 0,
    };
  });

  const setScroll = (value: number) => {
    const scroller = stageRef.current && getScroller(stageRef.current);
    scroller?.scrollTo({ left: value, behavior: "instant" });
  };

  const start = drawing?.view.left ?? 0;
  const amount = drawing?.amount ?? 0;
  const buttonShown = !!drawing?.buttons && amount > 0;
  const cover = drawing ? (drawing.bleed + drawing.space) * amount : 0;
  const faded = drawing
    ? (drawing.bleed + drawing.space + drawing.fade) * amount
    : 0;
  const line = (drawing?.view.bottom ?? 0) + 22;
  const inPixels = (value: number) => Math.round(value / SCALE);

  const overlay = drawing && (
    <>
      <Lines>
        <Guide x={start} />
        {part === "fade" && amount > 0 && (
          <>
            <Hatch
              box={{
                left: start + cover,
                width: faded - cover,
                top: drawing.view.top,
                height: drawing.view.height,
              }}
            />
            <Guide
              x={start + cover}
              tone="space"
              from={drawing.view.top}
              to={line + 6}
            />
            <Guide
              x={start + faded}
              tone="space"
              from={drawing.view.top}
              to={line + 6}
            />
            <Span from={start + cover} to={start + faded} at={line} />
          </>
        )}
        {part === "button" && drawing.button && buttonShown && (
          <>
            <Outline
              box={drawing.button}
              tone="space"
              radius={drawing.button.width / 2}
            />
            <Span
              from={drawing.button.left}
              to={drawing.button.right}
              at={line}
            />
          </>
        )}
        {part === "target" && drawing.area && drawing.buttons && (
          <>
            <Hatch box={drawing.area} />
            <Outline box={drawing.area} tone="space" />
            <Span from={drawing.area.left} to={drawing.area.right} at={line} />
            <Span
              vertical
              from={drawing.area.top}
              to={drawing.area.bottom}
              at={drawing.area.right + 14}
            />
          </>
        )}
        {part === "bleed" && (
          <>
            <Hatch box={{ ...drawing.view, width: drawing.bleed }} />
            <Hatch box={{ ...drawing.view, height: drawing.bleed }} />
            <Hatch
              box={{
                ...drawing.view,
                top: drawing.view.bottom - drawing.bleed,
                height: drawing.bleed,
              }}
            />
          </>
        )}
      </Lines>
      {part === "fade" && (
        <Tag x={start + faded + 8} y={line} anchor="start">
          {inPixels(faded - cover)} of {inPixels(drawing.fade)}
        </Tag>
      )}
      {(part === "button" || part === "target") && !drawing.buttons && (
        <Tag x={start + 8} y={line} anchor="start">
          no buttons on this screen
        </Tag>
      )}
      {part === "button" && drawing.button && drawing.buttons && (
        <Tag
          x={Math.max(start, drawing.button.right) + 8}
          y={line}
          anchor="start"
        >
          {buttonShown ? `${inPixels(drawing.button.width)} wide` : "hidden"}
        </Tag>
      )}
      {part === "target" && drawing.area && drawing.buttons && (
        <Tag x={drawing.area.right + 8} y={line} anchor="start">
          {inPixels(drawing.area.width)} × {inPixels(drawing.area.height)}
        </Tag>
      )}
      {part === "bleed" && (
        <Tag x={start + drawing.bleed + 8} y={line} anchor="start">
          {inPixels(drawing.bleed)}
        </Tag>
      )}
      <Tag x={start + 6} y={24} tone="guide" anchor="start">
        edge of the row
      </Tag>
    </>
  );
  return (
    <Drawing label="The end of a row, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: TOP,
              paddingLeft: 48,
              // The space for the lines and the values around a row of 2.5rem,
              // which grows with the font size of the page.
              height: `calc(${TOP + 64}px + ${2.5 * SCALE}rem)`,
            }}
          >
            <div
              className="origin-top-left"
              style={{
                width: Math.max(ROW_WIDTH, width / SCALE + 60),
                transform: `scale(${SCALE})`,
              }}
            >
              <Carousel $kind="row" previousButton={noTab} nextButton={noTab}>
                <CarouselScroller role="group" aria-label="Teams" {...noTab}>
                  {chips.map((chip) => (
                    <Button
                      key={chip}
                      {...noTab}
                      $layer
                      $border
                      $rounded="full"
                      aria-pressed={chip === selected}
                      className="shrink-0"
                      onClick={() => setSelected(chip)}
                    >
                      {chip}
                    </Button>
                  ))}
                </CarouselScroller>
              </Carousel>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Scrolled"
          min={0}
          max={MAX_SCROLL}
          stops={[2, 34]}
          value={Math.min(MAX_SCROLL, drawing?.scroll ?? 0)}
          // The row scrolls further than the slider.
          format={() => px(drawing?.scroll ?? 0)}
          onChange={setScroll}
        />
      </DrawingControls>
      <Parts label="Parts" parts={parts} value={part} onChange={setPart} />
    </Drawing>
  );
}
