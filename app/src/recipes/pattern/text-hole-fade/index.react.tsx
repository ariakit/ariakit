import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Pattern } from "@ariakit/ui/components/pattern.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";

export default function Example() {
  return (
    <Pattern
      $kind="dots"
      $size={5}
      $opacity={40}
      $fade="hole"
      // The hole stays clear for half of its size: 24rem across, a little wider
      // than the 20rem text column, and 60% of the height.
      $fadeSize="24rem 60%"
      render={<section aria-labelledby="hole-title" />}
      className="grid w-3xl max-w-full justify-items-center gap-4 rounded-2xl bg-linear-to-br from-sky-500/15 to-fuchsia-500/15 px-6 py-16 text-center"
    >
      <HeadingLevel level={2}>
        <Heading id="hole-title" $level={2} className="max-w-xs">
          Plan your next launch
        </Heading>
      </HeadingLevel>
      <Text render={<p />} $ink={70} className="max-w-xs">
        Share a roadmap with your team and keep every release on track.
      </Text>
      <Button $layer="brand" $kind="bevel">
        Start planning
      </Button>
    </Pattern>
  );
}
