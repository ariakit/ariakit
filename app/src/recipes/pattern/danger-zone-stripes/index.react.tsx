import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Pattern } from "@ariakit/ui/components/pattern.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";

export default function Example() {
  return (
    // The stripes take the danger color, and the frame keeps its own danger
    // border, because the pattern colors only itself.
    <Pattern
      $kind="stripes"
      $size={3}
      $color="danger"
      $opacity={28}
      // The stripes fade in over most of the width, so they are faint behind
      // the heading and the text and full behind the button.
      $fade="start"
      $fadeSize="70%"
      render={
        <Frame
          $border
          $edge="danger"
          $edgeWeight="bold"
          $rounded="xl"
          $p={4}
          render={<section aria-labelledby="danger-zone-title" />}
        />
      }
      className="flex w-2xl max-w-full flex-wrap items-center justify-between gap-4"
    >
      <div className="grid max-w-sm gap-1">
        <HeadingLevel level={2}>
          <Heading id="danger-zone-title" $level={5}>
            Danger zone
          </Heading>
        </HeadingLevel>
        <Text render={<p />} $ink={70}>
          Deleting this project removes its deployments, domains, and
          environment variables. You can&apos;t undo it.
        </Text>
      </div>
      <Button $layer="danger">Delete project</Button>
    </Pattern>
  );
}
