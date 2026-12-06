import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Pattern,
  PatternHalo,
} from "@ariakit/ui/components/pattern.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";

export default function Example() {
  return (
    <Pattern
      $kind="grid"
      $size={6}
      $fade="radial"
      render={<section aria-labelledby="release-notes-title" />}
      className="grid w-2xl max-w-full justify-items-center gap-4 px-6 py-20 text-center"
    >
      <HeadingLevel level={2}>
        <Heading id="release-notes-title" $level={1}>
          <PatternHalo>Release notes</PatternHalo>
        </Heading>
      </HeadingLevel>
      <Text render={<p />} $ink={70} className="max-w-md text-balance">
        <PatternHalo>
          Faster builds, new color tokens, and a calmer dark theme. Everything
          that changed in version 4.2.
        </PatternHalo>
      </Text>
      <Button $layer="brand" $kind="bevel">
        Read the changelog
      </Button>
    </Pattern>
  );
}
