import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Pattern } from "@ariakit/ui/components/pattern.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";

// A dark gradient over a large area has few colors to step through, so it shows
// rings of color. The glow starts from the layer color, so the text keeps the
// contrast of that layer.
const surface = `radial-gradient(
  farthest-corner at 50% 0%,
  oklch(from var(--ak-layer) calc(l + 0.14) calc(c + 0.05) h),
  var(--ak-layer) 75%
)`;

export default function Example() {
  return (
    // Fine grain over the gradient breaks up the rings, so the colors blend.
    <Pattern
      $kind="noise"
      $opacity={16}
      $layer="oklch(0.17 0.03 275)"
      $surface={surface}
      render={<section aria-labelledby="noise-gradient-title" />}
      className="grid w-3xl max-w-full justify-items-center gap-4 rounded-2xl px-6 py-24 text-center"
    >
      <HeadingLevel level={2}>
        <Heading id="noise-gradient-title" $level={1}>
          Launch week is here
        </Heading>
      </HeadingLevel>
      <Text render={<p />} $ink={80} className="max-w-md text-balance">
        Five days, five releases. Follow along as we ship the new editor, live
        previews, and faster builds.
      </Text>
      <Button $layer="brand" $kind="bevel">
        See the schedule
      </Button>
    </Pattern>
  );
}
