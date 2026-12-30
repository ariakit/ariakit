import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";

export default function Example() {
  return (
    <Prose className="w-72 max-w-full">
      <Heading render={<h2 />}>
        Offline maps <Badge $kind="solid">Beta</Badge>
      </Heading>
      <HeadingDescription>
        Save a trail map to use when you lose signal.
      </HeadingDescription>
    </Prose>
  );
}
