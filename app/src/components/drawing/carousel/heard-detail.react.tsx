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
  CarouselTab,
  CarouselTabList,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardParts } from "../heard-parts.react.tsx";
import type { HeardPart } from "../heard-parts.react.tsx";
import { readHeard } from "../heard.ts";
import { Tag } from "../marks.react.tsx";
import { getBox, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const slides = ["Lake", "Falls", "Beach", "Peaks"];

/** What each part of the carousel does, in the order of the page. */
const parts: HeardPart[] = [
  {
    longest: { name: "Landscapes", role: "carousel", states: [] },
    note: (
      <>
        People hear a carousel, and <Code>aria-label</Code> says what’s in it.
      </>
    ),
  },
  {
    longest: {
      name: "Previous slide",
      role: "button",
      states: ["unavailable"],
    },
    note: "At the first slide, this button does nothing, but the Tab key still reaches it.",
  },
  {
    longest: { name: "1 of 4", role: "slide", states: [] },
    note: "The name of a slide is its position.",
  },
  {
    longest: { name: "Next slide", role: "button", states: ["unavailable"] },
    note: "The buttons are before and after the slides, so the Tab key goes through the carousel in this order.",
  },
  {
    longest: { name: "Slide 1", role: "tab", states: ["selected", "1 of 4"] },
    note: "The dots are tabs, so the arrow keys move between them.",
  },
];

const results = {
  named:
    "After a press or a scroll, screen readers also say which slide shows now.",
  unnamed:
    "Without a name, people hear that there’s a carousel, but not what’s in it.",
};

/** Finds the parts of the carousel in the order of the page. */
function getParts(stage: HTMLElement) {
  const carousel = stage.querySelector("[aria-roledescription=carousel]");
  const dot = carousel?.querySelector("[role=tab][aria-selected=true]");
  const slideId = dot?.getAttribute("aria-controls");
  const slide = slideId && stage.ownerDocument.getElementById(slideId);
  const previous = carousel?.querySelector("[data-carousel-button=start]");
  const next = carousel?.querySelector("[data-carousel-button=end]");
  if (!carousel || !previous || !slide || !next || !dot) return null;
  return [carousel, previous, slide, next, dot];
}

export default function CarouselHeardDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);

  const lines = useMeasure(stageRef, (stage) => {
    return (
      getParts(stage)?.map((part) => ({
        box: getBox(part, stage),
        heard: readHeard(part),
      })) ?? null
    );
  });

  return (
    <Drawing label="What a screen reader reads for each part of a carousel">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={lines?.map(({ box }, index) => {
            const [carousel] = lines;
            if (!carousel) return null;
            // The numbers of the parts in the row are above it, and the one of
            // the dot is below.
            const isDot = index === lines.length - 1;
            const x = index ? (box.left + box.right) / 2 : carousel.box.left;
            const y = isDot ? box.bottom + 16 : carousel.box.top - 14;
            return (
              <Tag key={index} x={x} y={y}>
                {index + 1}
              </Tag>
            );
          })}
        >
          <div className="flex justify-center px-8 pt-10 pb-10">
            <Carousel
              // The name of a region would add a landmark to the page.
              role="group"
              aria-label={hasLabel ? "Landscapes" : undefined}
              className="w-88 max-w-full"
            >
              {/* The slides have no links or buttons, so browsers make the
                  scroller a Tab stop, which needs a name. */}
              <CarouselScroller
                role="group"
                aria-label="Row of slides"
                tabIndex={0}
              >
                {slides.map((title) => (
                  <CarouselSlide key={title}>
                    <Frame
                      $layer
                      $lightnessOffset
                      $border
                      // The row cuts off a ring.
                      $borderType="inset"
                      $rounded="xl"
                      className="grid h-32 place-items-center"
                    >
                      {title}
                    </Frame>
                  </CarouselSlide>
                ))}
              </CarouselScroller>
              <CarouselTabList>
                {slides.map((title) => (
                  <CarouselTab key={title} />
                ))}
              </CarouselTabList>
            </Carousel>
          </div>
        </Stage>
        <HeardParts
          label="Parts"
          parts={parts.map((part, index) => ({
            ...part,
            heard: lines?.[index]?.heard,
          }))}
        />
      </DrawingBox>
      <DrawingControls className="items-start sm:grid-cols-[auto_minmax(0,1fr)]">
        <Switch label="aria-label" checked={hasLabel} onChange={setHasLabel} />
        <DrawingStatus texts={Object.values(results)}>
          {hasLabel ? results.named : results.unnamed}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
