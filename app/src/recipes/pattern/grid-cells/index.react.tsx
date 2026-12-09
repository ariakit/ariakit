import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Pattern,
  PatternCell,
  PatternRow,
} from "@ariakit/ui/components/pattern.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";

const stats = [
  { value: "40+", label: "Components" },
  { value: "2.1M", label: "Weekly downloads" },
  { value: "AA", label: "Contrast by default" },
];

// The gradient mixes two hues into the layer color, so it follows the light and
// dark themes. The cells repaint it, lined up with the section.
const surface = `linear-gradient(
  135deg,
  color-mix(in oklab, var(--ak-layer), oklch(0.7 0.14 230) 22%),
  var(--ak-layer) 50%,
  color-mix(in oklab, var(--ak-layer), oklch(0.66 0.2 330) 22%)
)`;

export default function Example() {
  return (
    <Pattern
      $kind="grid"
      $size={6}
      $fade="radial"
      $surface={surface}
      cells
      render={<section aria-labelledby="grid-cells-title" />}
      className="w-3xl max-w-full rounded-2xl px-4 py-12 text-center"
    >
      <PatternCell>
        <HeadingLevel level={2}>
          <Heading id="grid-cells-title" $level={1}>
            Build on a steady grid
          </Heading>
        </HeadingLevel>
      </PatternCell>
      <PatternCell>
        <Text render={<p />} $ink={70} className="max-w-md text-balance">
          Every block rounds up to whole squares, so the lines run between them
          at any width.
        </Text>
      </PatternCell>
      <PatternCell $space={1}>
        <div className="flex flex-wrap justify-center gap-2">
          <Button $layer="brand" $kind="bevel">
            Get started
          </Button>
          <Button>Read the guide</Button>
        </div>
      </PatternCell>
      {/* Each stat is eight columns, an even number, so a wrapped line of
          stats centers on the modules too. */}
      <PatternRow $space={2} render={<ul />} className="justify-center">
        {stats.map((stat) => (
          // Eight columns fit the widest stat and make an even row of 24
          // modules, so the stats share one width and the row centers on the
          // grid.
          <PatternCell key={stat.label} $columns={8} render={<li />}>
            <strong className="block text-2xl font-semibold">
              {stat.value}
            </strong>
            <Text $ink={70} className="block text-sm">
              {stat.label}
            </Text>
          </PatternCell>
        ))}
      </PatternRow>
    </Pattern>
  );
}
