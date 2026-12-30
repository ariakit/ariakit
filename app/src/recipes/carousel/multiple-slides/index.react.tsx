import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Carousel,
  CarouselSlide,
  CarouselTab,
  CarouselTabList,
  CarouselScroller,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { getPhoto } from "../../photos.ts";

const meals = [
  {
    title: "Chickpea bowl",
    text: "Avocado, radish, and red cabbage. 20 minutes.",
    photo: "1512621776951-a57141f2eefd",
  },
  {
    title: "Tomato soup",
    text: "Roasted, with a spoon of cream. 40 minutes.",
    photo: "1547592166-23ac45744acd",
  },
  {
    title: "Seared salmon",
    text: "With a fresh salsa on top. 25 minutes.",
    photo: "1467003909585-2f8a72700288",
  },
  {
    title: "Pasta salad",
    text: "Pesto, cherry tomatoes, and greens. 15 minutes.",
    photo: "1473093295043-cdd812d0e601",
  },
  {
    title: "Cheese pizza",
    text: "Two cheeses on a thin base. 30 minutes.",
    photo: "1513104890138-7c749659a591",
  },
  {
    title: "Banana pancakes",
    text: "A tall stack with maple syrup. 20 minutes.",
    photo: "1567620905732-2d1ec7ab7445",
  },
  {
    title: "Raspberry cake",
    text: "Sponge and cream in two layers. 1 hour.",
    photo: "1565958011703-44f9829ba187",
  },
];

// One, two, or three slides share the row as it grows, less the gaps between
// them.
const slideWidth =
  "@lg/meals:basis-[calc((100%-var(--carousel-gap))/2)] @3xl/meals:basis-[calc((100%-2*var(--carousel-gap))/3)]";

export default function Example() {
  return (
    <div className="@container/meals w-[52rem] max-w-full">
      {/* Leave room for the rings that draw card borders outside light
          surfaces. */}
      <Carousel aria-label="Meal ideas" $bleed={1}>
        {/* With fades, each page shows whole cards between the buttons, and
            the cards beside it fade at the ends. */}
        <CarouselScroller $fade>
          {meals.map((meal) => (
            <CarouselSlide key={meal.title} className={slideWidth}>
              <Frame
                $layer
                $border
                $rounded="xl"
                $p={4}
                className="grid h-full grid-rows-[auto_1fr_auto] gap-3"
              >
                {/* The title names the meal, so the photo is decorative. */}
                <Frame $cover $p="none" $lightnessPush className="aspect-5/3">
                  <img
                    loading="lazy"
                    {...getPhoto(meal.photo, 400, 240)}
                    alt=""
                    className="size-full rounded-[inherit] object-cover"
                  />
                </Frame>
                <div className="grid content-start gap-1">
                  <p className="font-medium">{meal.title}</p>
                  <p className="ak-ink-80 text-sm">{meal.text}</p>
                </div>
                <Button $layer $border className="justify-self-start">
                  Add to plan
                </Button>
              </Frame>
            </CarouselSlide>
          ))}
        </CarouselScroller>
        <CarouselTabList>
          {meals.map((meal) => (
            <CarouselTab key={meal.title} />
          ))}
        </CarouselTabList>
      </Carousel>
    </div>
  );
}
