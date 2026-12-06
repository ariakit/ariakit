import type { FrameProps } from "@ariakit/ui/components/frame.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Pattern,
  PatternHalo,
} from "@ariakit/ui/components/pattern.ariakit.react";

// The image is a mask, so only its opaque pixels matter, not its colors. A
// path-relative URL would load from the style sheet, not from this page.
const waveTile = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="16"><path d="M0 8q8-8 16 0t16 0" fill="none" stroke="black" stroke-width="1.5"/></svg>`,
)}")`;

const surfaces = [
  { label: "Page surface", props: {} },
  { label: "Brand surface", props: { $layer: "brand" } },
  { label: "Inverted surface", props: { $layer: true, $invert: true } },
] satisfies { label: string; props: FrameProps }[];

export default function Example() {
  return (
    <div className="w-3xl max-w-full">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
        {surfaces.map(({ label, props }) => (
          // The frame paints the surface, and the pattern inside it takes its
          // color from that surface.
          <Frame
            key={label}
            {...props}
            $rounded="xl"
            $p="none"
            render={<li />}
            className="grid"
          >
            <Pattern
              $image={waveTile}
              $size={8}
              $opacity={30}
              className="grid h-36 place-items-center rounded-[inherit] text-sm font-medium"
            >
              <PatternHalo>{label}</PatternHalo>
            </Pattern>
          </Frame>
        ))}
      </ul>
    </div>
  );
}
