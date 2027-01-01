import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";

export default function Example() {
  return (
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p={5}
      $gap="auto"
      className="grid w-[28rem] max-w-full shadow-sm"
    >
      <div className="grid gap-2">
        <div className="flex items-center gap-2 text-sm">
          <Badge>Draft</Badge>
          <span className="ak-ink-70">Saved 2 minutes ago</span>
        </div>
        <HeadingLevel level={3}>
          <Heading $level={3}>What 40 interviews taught us</Heading>
        </HeadingLevel>
        <p className="ak-ink-70">
          People don’t ask for fewer steps. They ask how many are left.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button>Discard</Button>
        <Button $border>Preview</Button>
        <Button $layer="brand">Publish</Button>
      </div>
    </Frame>
  );
}
