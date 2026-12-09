import { Button } from "@ariakit/ui/components/button.ariakit.react";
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
    <Pattern
      $kind="grid"
      $size={6}
      $fade="radial"
      cells
      render={<section aria-labelledby="release-notes-title" />}
      className="w-2xl max-w-full px-6 py-16 text-center"
    >
      <PatternCell>
        <HeadingLevel level={2}>
          <Heading id="release-notes-title" $level={1}>
            Release notes
          </Heading>
        </HeadingLevel>
      </PatternCell>
      <PatternCell>
        <Text render={<p />} $ink={70} className="max-w-md text-balance">
          Faster builds, new color tokens, and a calmer dark theme. Everything
          that changed in version 4.2.
        </Text>
      </PatternCell>
      {/* A button has its own box, so its cell needs little room, and the label
          stays on one line on a narrow screen. */}
      <PatternCell $space={1} $px={1}>
        <Button $layer="brand" $kind="bevel">
          Read the changelog
        </Button>
      </PatternCell>
    </Pattern>
  );
}
