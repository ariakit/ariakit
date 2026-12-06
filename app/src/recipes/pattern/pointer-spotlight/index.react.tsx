import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Pattern,
  PatternHalo,
} from "@ariakit/ui/components/pattern.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import type { PointerEvent } from "react";

// Sets the custom properties directly, so moving the pointer does not render
// the component again.
function moveSpotlight(event: PointerEvent<HTMLElement>) {
  const element = event.currentTarget;
  const rect = element.getBoundingClientRect();
  element.style.setProperty("--spotlight-x", `${event.clientX - rect.left}px`);
  element.style.setProperty("--spotlight-y", `${event.clientY - rect.top}px`);
}

function resetSpotlight(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty("--spotlight-x");
  event.currentTarget.style.removeProperty("--spotlight-y");
}

export default function Example() {
  return (
    <Pattern
      $kind="grid"
      $size={6}
      $opacity={30}
      $fade="radial"
      $fadeSize={40}
      $fadeAt="var(--spotlight-x, 50%) var(--spotlight-y, 50%)"
      render={<section aria-labelledby="spotlight-title" />}
      onPointerMove={moveSpotlight}
      onPointerLeave={resetSpotlight}
      className="grid w-2xl max-w-full justify-items-center gap-3 px-6 py-20 text-center"
    >
      <HeadingLevel level={2}>
        <Heading id="spotlight-title" $level={2}>
          <PatternHalo>Built for every screen</PatternHalo>
        </Heading>
      </HeadingLevel>
      <Text render={<p />} $ink={70} className="max-w-sm">
        <PatternHalo>
          Move the pointer over this section to light up the grid around it.
        </PatternHalo>
      </Text>
    </Pattern>
  );
}
