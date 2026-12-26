import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import { useId } from "react";

export default function Example() {
  const headingId = useId();
  return (
    <Frame
      render={<section aria-labelledby={headingId} />}
      $lighten
      $border
      $rounded="xl"
      $p={4}
      $orientation="vertical"
      className="flex h-80 w-96 max-w-full flex-col gap-4"
    >
      <Heading id={headingId} $level={5}>
        Rental agreement
      </Heading>
      {/* The area takes the height that the header and the footer leave, and it
          covers the side padding of the card, so its scrollbar sits at the edge
          of the card. */}
      <Scroller
        aria-labelledby={headingId}
        $cover
        $p={4}
        $scrollFade
        className="flex-1 py-0"
      >
        <div className="grid gap-3 text-sm">
          {terms.map((term) => (
            <p key={term}>{term}</p>
          ))}
        </div>
      </Scroller>
      <div className="flex justify-end gap-2">
        <Button>Decline</Button>
        <Button $kind="bevel" $layer="brand">
          Accept
        </Button>
      </div>
    </Frame>
  );
}

const terms = [
  "The equipment stays the property of the rental company. The customer keeps it in the condition in which it was delivered and tells the company about any damage within one day.",
  "The rental starts on the day of delivery and ends on the day of return. A day that has started counts as a full day.",
  "The deposit is returned within five working days after the return, less the cost of repairs that normal use does not explain.",
  "The customer can cancel without a fee up to two days before the delivery. After that, the company charges the first day.",
  "Only people whom the customer names in the order can use the equipment. The customer makes sure that they have read the safety notes.",
];
