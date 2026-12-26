import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { useId } from "react";

export default function Example() {
  const headingId = useId();
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      $orientation="vertical"
      className="grid w-80 max-w-full gap-3"
    >
      <Heading id={headingId} $level={5}>
        Activity
      </Heading>
      {/* The panel holds only text, so the area itself is a tab stop while it
          overflows, and the heading names it. */}
      <Scroller
        aria-labelledby={headingId}
        $cover
        $p={4}
        $maxHeight="15rem"
        $scrollFade
        className="pt-0"
      >
        <ul className="grid gap-3 text-sm">
          {events.map((event) => (
            <li key={event.text}>
              {event.text}
              <Text $size="sm" $ink={70} render={<p />}>
                {event.time}
              </Text>
            </li>
          ))}
        </ul>
      </Scroller>
    </Frame>
  );
}

const events = [
  { text: "Maya published the pricing page", time: "4 minutes ago" },
  { text: "The nightly backup finished", time: "1 hour ago" },
  { text: "Omar invited two people", time: "3 hours ago" },
  { text: "Priya archived the summer campaign", time: "5 hours ago" },
  { text: "The search index was rebuilt", time: "Yesterday" },
  { text: "Jonas renamed the billing project", time: "Yesterday" },
  { text: "Maya approved the new contract", time: "2 days ago" },
  { text: "The certificate was renewed", time: "3 days ago" },
];
