import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Pattern,
  PatternCell,
} from "@ariakit/ui/components/pattern.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";

export default function Example() {
  return (
    // The cells start at the start edge, as the text of a page does, and the
    // dots fade out away from them, toward the bottom end.
    <Pattern
      $kind="dots"
      $size={6}
      $center={false}
      $fade="bottom-end"
      cells
      render={<section aria-labelledby="framed-cells-title" />}
      className="w-3xl max-w-full px-6 py-12"
    >
      <PatternCell $corners $justify="start">
        <Text $size="sm" $ink={70}>
          Getting started
        </Text>
      </PatternCell>
      {/* The cells are one gutter apart, so their bounding boxes share the
          lines between them, and the brand outline of the title paints over
          the neutral ones. */}
      <PatternCell $corners $edge="brand" $edgeRaw $justify="start" $py={2}>
        <HeadingLevel level={2}>
          <Heading id="framed-cells-title" $level={1}>
            Install the components
          </Heading>
        </HeadingLevel>
      </PatternCell>
      <PatternCell $corners $justify="stretch" $py={2}>
        <Text render={<p />} $ink={70}>
          Add the package, import the styles once, and copy the components that
          you need into your app.
        </Text>
      </PatternCell>
    </Pattern>
  );
}
