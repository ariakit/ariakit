import {
  Carousel,
  CarouselSlide,
  CarouselTab,
  CarouselTabList,
  CarouselScroller,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { getPhoto } from "../photos.ts";

const trips = [
  {
    title: "Row across the lake",
    text: "Rent a boat at the pier and cross in an hour.",
    photo: "1501785888041-af3ef285b470",
    alt: "A rowing boat on a green lake between steep mountains",
  },
  {
    title: "Walk to the falls",
    text: "The path stays dry until the last bend.",
    photo: "1476610182048-b716b8518aae",
    alt: "A waterfall that drops from a green cliff under a pink sky",
  },
  {
    title: "Wait for the lights",
    text: "Clear winter nights give you the best chance.",
    photo: "1531366936337-7c912a4589a7",
    alt: "Green and purple northern lights over a snowy hill",
  },
  {
    title: "Swim at sunrise",
    text: "The beach is empty before eight.",
    photo: "1507525428034-b723cf961d3e",
    alt: "Low waves on a sandy beach at sunrise",
  },
  {
    title: "Sleep above the clouds",
    text: "The hut opens in June, and every bed has a view.",
    photo: "1506905925346-21bda4d32df4",
    alt: "Snowy peaks above a sea of clouds at dusk",
  },
];

export default function Example() {
  return (
    <Carousel
      aria-label="Trips"
      className="w-[28rem] max-w-full"
      // The buttons lie on the photos. A ring lets the photo show through their
      // line, also in dark mode.
      previousButton={{ $borderType: "ring" }}
      nextButton={{ $borderType: "ring" }}
    >
      {/* The slides have no links or buttons, so browsers make the scroller a
          Tab stop, where the arrow keys scroll it. It needs a name there. */}
      <CarouselScroller role="group" aria-label="Trip photos" tabIndex={0}>
        {trips.map((trip) => (
          <CarouselSlide key={trip.title}>
            <Frame
              $layer="black"
              $rounded="xl"
              $p={5}
              className="relative grid h-64 content-end"
            >
              <img
                {...getPhoto(trip.photo, 448, 256)}
                alt={trip.alt}
                className="absolute inset-0 size-full rounded-[inherit] object-cover"
              />
              {/* The shade keeps the text readable on a bright photo. */}
              <div className="absolute inset-0 rounded-[inherit] bg-linear-to-t from-black/90 to-transparent to-85%" />
              <div className="relative grid gap-1">
                <p className="text-lg font-medium">{trip.title}</p>
                <p>{trip.text}</p>
              </div>
            </Frame>
          </CarouselSlide>
        ))}
      </CarouselScroller>
      <CarouselTabList>
        {trips.map((trip) => (
          <CarouselTab key={trip.title} />
        ))}
      </CarouselTabList>
    </Carousel>
  );
}
