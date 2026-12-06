import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Blockquote,
  BlockquoteCaption,
  BlockquoteFigure,
} from "@ariakit/ui/components/blockquote.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";

interface Testimonial {
  quote: string;
  name: string;
  initials: string;
  role: string;
  hue: "magenta" | "blue";
}

const testimonials: Testimonial[] = [
  {
    quote:
      "We replaced three hand-made menus in one week, and the keyboard bugs went away with them.",
    name: "Rosa Delgado",
    initials: "RD",
    role: "Product manager, Northwind",
    hue: "magenta",
  },
  {
    quote:
      "Our design system finally behaves the same in every app, from the settings page to the editor.",
    name: "Kenji Sato",
    initials: "KS",
    role: "Engineering lead, Lumen",
    hue: "blue",
  },
];

export default function Example() {
  return (
    // The list can't query its own width, so a wrapper is the container.
    <div className="@container/testimonials w-[44rem] max-w-full">
      <ul
        aria-label="Testimonials"
        className="grid gap-4 @[36rem]/testimonials:grid-cols-2"
      >
        {testimonials.map((testimonial) => (
          <li key={testimonial.name} className="grid">
            <BlockquoteFigure
              $lighten
              $border
              $rounded="xl"
              $p={6}
              className="justify-between gap-6"
            >
              <Blockquote $bar={false} $size={1.125} $weight="medium">
                <p>{testimonial.quote}</p>
              </Blockquote>
              <BlockquoteCaption>
                <SlotFrame $p="none">
                  {/* The slot spans the name and the role, and the avatar
                      fills it. The name follows the avatar, so the avatar
                      stays decorative. */}
                  <SlotFrameSlot $kind="box" $rowSpan={2}>
                    <Avatar $layer="brand" $hue={testimonial.hue}>
                      {testimonial.initials}
                    </Avatar>
                  </SlotFrameSlot>
                  <SlotFrameText>
                    <span className="ak-ink-100 block font-medium">
                      {testimonial.name}
                    </span>
                    <span className="block">{testimonial.role}</span>
                  </SlotFrameText>
                </SlotFrame>
              </BlockquoteCaption>
            </BlockquoteFigure>
          </li>
        ))}
      </ul>
    </div>
  );
}
