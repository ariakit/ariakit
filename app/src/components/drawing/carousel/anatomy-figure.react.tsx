/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/carousel.ariakit.react";
import {
  Carousel,
  CarouselButton,
  CarouselScroller,
  CarouselSlide,
  CarouselTab,
  CarouselTabList,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Carousel",
    side: "end",
    at: 0.1,
    text: "The frame around the slides and their controls.",
    props: [
      { name: "aria-label", text: "The name for screen readers." },
      {
        name: "$kind",
        text: "slides moves one slide at a time, and row scrolls freely.",
      },
      {
        name: "$buttons",
        text: "Shows the buttons only for a mouse, or always.",
      },
    ],
  },
  {
    name: "CarouselScroller",
    side: "start",
    at: 0.2,
    text: "The area that scrolls. People can swipe it, or use the buttons, which it adds.",
    props: [
      { name: "$gap", text: "The space between the slides." },
      { name: "$snap", text: "Whether it stops at a slide." },
      { name: "$fade", text: "Fades an end with more slides behind it." },
    ],
  },
  {
    name: "CarouselSlide",
    side: "top",
    text: "One slide. Screen readers say its place, such as “2 of 5”.",
  },
  {
    name: "CarouselButton",
    side: "end",
    text: "Goes to the next or the previous slide. At the end, it’s disabled. In a row of cards, it hides.",
  },
  {
    name: "CarouselTabList",
    side: "start",
    text: "The dots below the slides. Each one shows its slide.",
  },
  {
    name: "CarouselTab",
    side: "end",
    text: "The dot of one slide, with a name for screen readers, such as “Slide 2”.",
  },
];

const slides = ["Lake", "Falls", "Beach"];

export default function CarouselAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a carousel"
      parts={parts}
      defaultPart="CarouselSlide"
      width={272}
    >
      <Carousel
        data-part="Carousel"
        aria-label="Trips"
        $buttons="always"
        nextButton={<CarouselButton data-part="CarouselButton" $side="end" />}
      >
        <CarouselScroller data-part="CarouselScroller">
          {slides.map((slide, index) => (
            <CarouselSlide
              key={slide}
              data-part={index === 0 ? "CarouselSlide" : undefined}
            >
              <Frame
                $layer
                $lightnessOffset
                $rounded="xl"
                className="grid h-32 place-items-center"
              >
                {slide}
              </Frame>
            </CarouselSlide>
          ))}
        </CarouselScroller>
        <CarouselTabList data-part="CarouselTabList">
          {slides.map((slide, index) => (
            <CarouselTab
              key={slide}
              data-part={
                index === slides.length - 1 ? "CarouselTab" : undefined
              }
            />
          ))}
        </CarouselTabList>
      </Carousel>
    </Anatomy>
  );
}
