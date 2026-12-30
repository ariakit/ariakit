import {
  Carousel,
  CarouselScroller,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { getPhoto } from "../../photos.ts";

const episodes = [
  { id: "pier", title: "The Pier", photo: "1439066615861-d1af74d74000" },
  { id: "forest", title: "The Forest", photo: "1441974231531-c6227db76b6e" },
  { id: "canyon", title: "The Canyon", photo: "1474044159687-1ee9f3a51722" },
  { id: "market", title: "The Market", photo: "1533900298318-6b8da08a523e" },
  { id: "lodge", title: "The Lodge", photo: "1510798831971-661eb04b3739" },
  { id: "dunes", title: "The Dunes", photo: "1473580044384-7ba9967e16a0" },
  { id: "bridge", title: "The Bridge", photo: "1501594907352-04cda38ebc29" },
  { id: "city", title: "The City", photo: "1480714378408-67cf0d13bc1b" },
];

export default function Example() {
  return (
    <section
      aria-labelledby="continue-watching"
      className="grid w-[40rem] max-w-full gap-2"
    >
      <h2 id="continue-watching" className="font-medium">
        Continue watching
      </h2>
      {/* The bleed leaves room around a thumbnail that grows, and the buttons
          center on the thumbnails, below that room, not on their titles. */}
      <Carousel $kind="row" $bleed={3} $buttonCenter="calc(11em * 9 / 32)">
        <CarouselScroller aria-labelledby="continue-watching" render={<ul />}>
          {episodes.map((episode, index) => (
            <li key={episode.id} className="shrink-0">
              <a
                href={`#${episode.id}`}
                className="group grid w-44 gap-1.5 rounded-lg outline-offset-2"
              >
                {/* The title names the episode, so the photo is decorative. */}
                <Frame
                  $lightnessPush
                  $rounded="lg"
                  $p="none"
                  render={
                    <img
                      loading="lazy"
                      {...getPhoto(episode.photo, 176, 99)}
                      alt=""
                    />
                  }
                  className="aspect-video w-full object-cover transition-transform group-hover:scale-105 group-focus-visible:scale-105 motion-reduce:transition-none"
                />
                <span className="grid text-sm">
                  <span className="font-medium">{episode.title}</span>
                  <span className="ak-ink-70">Episode {index + 1}</span>
                </span>
              </a>
            </li>
          ))}
        </CarouselScroller>
      </Carousel>
    </section>
  );
}
