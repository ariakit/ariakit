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
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { getPhoto } from "#app/recipes/photos.ts";
import { DoDontDrawing } from "../do-dont.react.tsx";

// Each photo has bright parts behind the text.
const stays = [
  {
    title: "Cabin by the sea",
    text: "Two nights from $180",
    photo: "1507525428034-b723cf961d3e",
    alt: "Foam of a low wave on a bright sandy beach",
  },
  {
    title: "Studio with a garden",
    text: "Three nights from $210",
    photo: "1513694203232-719a280e022f",
    alt: "A white room with a dark sofa, a plant, and a lamp",
  },
  {
    title: "Loft with a desk",
    text: "Five nights from $340",
    photo: "1499951360447-b19be8fe80f5",
    alt: "A laptop on a light wooden desk beside a window",
  },
];

interface StaysProps {
  shade?: boolean;
}

function Stays({ shade }: StaysProps) {
  return (
    <Carousel
      // A group, because a region would add a landmark to the page.
      role="group"
      aria-label="Places to stay"
      className="w-72 max-w-full"
      previousButton={{ $borderType: "ring" }}
      nextButton={{ $borderType: "ring" }}
    >
      <CarouselScroller>
        {stays.map((stay) => (
          <CarouselSlide key={stay.title}>
            <Frame
              $layer="black"
              $rounded="xl"
              $p={4}
              className="relative grid h-52 content-end"
            >
              <img
                {...getPhoto(stay.photo, 288, 208)}
                alt={stay.alt}
                loading="lazy"
                className="absolute inset-0 size-full rounded-[inherit] object-cover"
              />
              {shade && (
                <div className="absolute inset-0 rounded-[inherit] bg-linear-to-t from-black/90 to-transparent to-85%" />
              )}
              <div className="relative">
                <p className="text-lg font-medium">{stay.title}</p>
                <p className="text-sm">{stay.text}</p>
              </div>
            </Frame>
          </CarouselSlide>
        ))}
      </CarouselScroller>
      <CarouselTabList>
        {stays.map((stay) => (
          <CarouselTab key={stay.title} />
        ))}
      </CarouselTabList>
    </Carousel>
  );
}

export default function PhotoTextDetail() {
  return (
    <DoDontDrawing
      label="White text on photos with a dark gradient, and without it"
      do={{
        text: "Put a dark gradient behind the text. It stays easy to read.",
        children: <Stays shade />,
      }}
      dont={{
        text: "Put white text right on a photo. It gets lost where the photo is bright.",
        children: <Stays />,
      }}
    />
  );
}
