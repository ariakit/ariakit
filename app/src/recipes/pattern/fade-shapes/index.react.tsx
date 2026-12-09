import type { PatternProps } from "@ariakit/ui/components/pattern.ariakit.react";
import {
  Pattern,
  PatternHalo,
} from "@ariakit/ui/components/pattern.ariakit.react";

const fades = [
  { fade: "edges", label: "Edges" },
  { fade: "x", label: "Both sides" },
  { fade: "y", label: "Top and bottom" },
  { fade: "top", label: "Top" },
  { fade: "bottom", label: "Bottom" },
  { fade: "start", label: "Start" },
  { fade: "end", label: "End" },
  { fade: "top-start", label: "Top start" },
  { fade: "top-end", label: "Top end" },
  { fade: "bottom-start", label: "Bottom start" },
  { fade: "bottom-end", label: "Bottom end" },
  { fade: "radial", label: "Radial" },
  { fade: "hole", label: "Hole" },
] satisfies { fade: PatternProps["$fade"]; label: string }[];

export default function Example() {
  return (
    <div className="w-3xl max-w-full">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3">
        {fades.map(({ fade, label }) => (
          <Pattern
            key={fade}
            $kind="grid"
            $fade={fade}
            $opacity={30}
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
