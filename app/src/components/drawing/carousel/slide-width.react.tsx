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
  Carousel,
  CarouselScroller,
  CarouselSlide,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Hatch, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";
import { getCover, getScroller } from "./row.react.tsx";

const titles = [
  "Kanban board",
  "Sprint planning",
  "Bug tracker",
  "Release notes",
  "Meeting notes",
  "Roadmap",
  "Retrospective",
];

const TOP = 64;

export default function SlideWidthFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(3);
  const [gap, setGap] = useState(3);
  const drawing = useMeasure(stageRef, (stage) => {
    const scroller = getScroller(stage);
    if (!scroller) return null;
    const cover = getCover(scroller);
    const view = getBox(scroller, stage);
    const clear = { from: view.left + cover.start, to: view.right - cover.end };
    const boxes = Array.from(scroller.children, (slide) =>
      getBox(slide, stage),
    );
    const [first, second] = boxes;
    if (!first || !second) return null;
    return {
      view,
      clear,
      // While the row moves, it's possible that no slide is fully in view.
      width: first.width,
      gap: second.left - first.right,
      slides: boxes.filter((slide) => {
        return slide.left > clear.from - 2 && slide.right < clear.to + 2;
      }),
    };
  });
  const slides = drawing?.slides ?? [];
  const total = drawing ? drawing.clear.to - drawing.clear.from : 0;
  const slide = drawing?.width ?? 0;
  const basis =
    count === 1
      ? "100%"
      : `calc((100% - ${count - 1} * var(--carousel-gap)) / ${count})`;
  const overlay = drawing && (
    <>
      <Lines>
        <Guide x={drawing.clear.from} to={drawing.view.bottom + 12} />
        <Guide x={drawing.clear.to} to={drawing.view.bottom + 12} />
        <Span
          tone="guide"
          from={drawing.clear.from}
          to={drawing.clear.to}
          at={32}
        />
        {slides.map((slide, index) => {
          const next = slides[index + 1];
          return (
            <g key={index}>
              {next && (
                <Hatch
                  box={{
                    left: slide.right,
                    top: slide.top,
                    width: next.left - slide.right,
                    height: slide.height,
                  }}
                />
              )}
              <Span
                tone="quiet"
                from={slide.left}
                to={slide.right}
                at={slide.bottom + 24}
              />
            </g>
          );
        })}
      </Lines>
      <Tag x={(drawing.clear.from + drawing.clear.to) / 2} y={32} tone="guide">
        100% = {Math.round(total)}
      </Tag>
      {slides.map((slide, index) => {
        const next = slides[index + 1];
        return (
          <span key={index} className="contents">
            <Tag
              x={(slide.left + slide.right) / 2}
              y={slide.bottom + 24}
              tone="quiet"
            >
              {Math.round(slide.width)}
            </Tag>
            {next && next.left - slide.right > 0 && (
              <Tag x={(slide.right + next.left) / 2} y={slide.bottom + 46}>
                {Math.round(next.left - slide.right)}
              </Tag>
            )}
          </span>
        );
      })}
    </>
  );
  return (
    <Drawing label="Slides with the gaps between them">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div className="px-4 pb-20 sm:px-8" style={{ paddingTop: TOP }}>
            <Carousel aria-label="Templates" $bleed={1}>
              {/* The slides have no links or buttons, so browsers make the
                  scroller a Tab stop, which needs a name. */}
              <CarouselScroller
                role="group"
                aria-label="Template slides"
                tabIndex={0}
                $fade
                $gap={gap}
              >
                {titles.map((title) => (
                  <CarouselSlide key={title} style={{ flexBasis: basis }}>
                    <Frame
                      $layer
                      $border
                      $rounded="xl"
                      $p={4}
                      className="h-28 min-w-0 truncate font-medium"
                    >
                      {title}
                    </Frame>
                  </CarouselSlide>
                ))}
              </CarouselScroller>
            </Carousel>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          <Range
            label="Slides in view"
            min={1}
            max={4}
            value={count}
            onChange={setCount}
          />
          <Range
            label="Gap"
            min={0}
            max={8}
            value={gap}
            format={(value) => `$gap={${value}}`}
            onChange={setGap}
          />
        </div>
        <p className="font-mono text-xs leading-6">
          <span className="ak-ink-60">basis = </span>
          {count === 1 ? (
            `100% = ${Math.round(slide)}px`
          ) : (
            <>
              ({Math.round(total)} −{" "}
              <Ink tone="space">
                {count - 1} × {Math.round(drawing?.gap ?? gap * 4)}
              </Ink>
              ) ÷ {count} = {Math.round(slide)}px
            </>
          )}
        </p>
      </DrawingControls>
    </Drawing>
  );
}
