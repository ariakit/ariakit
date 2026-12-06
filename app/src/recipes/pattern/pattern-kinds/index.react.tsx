import type { PatternProps } from "@ariakit/ui/components/pattern.ariakit.react";
import {
  Pattern,
  PatternHalo,
} from "@ariakit/ui/components/pattern.ariakit.react";

const kinds = [
  { kind: "dots", label: "Dots" },
  { kind: "grid", label: "Grid" },
  { kind: "lines", label: "Lines" },
  { kind: "stripes", label: "Stripes" },
  { kind: "checkerboard", label: "Checkerboard" },
  { kind: "crosses", label: "Crosses" },
  { kind: "graph", label: "Graph paper" },
  { kind: "noise", label: "Noise" },
] satisfies { kind: PatternProps["$kind"]; label: string }[];

export default function Example() {
  return (
    <div className="w-3xl max-w-full">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
        {kinds.map(({ kind, label }) => (
          <Pattern
            key={kind}
            $kind={kind}
            render={<li />}
            className="grid h-32 place-items-center rounded-xl text-sm font-medium"
          >
            <PatternHalo>{label}</PatternHalo>
          </Pattern>
        ))}
      </ul>
    </div>
  );
}
