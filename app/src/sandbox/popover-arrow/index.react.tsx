import * as Ariakit from "@ariakit/react";
import type { CSSProperties } from "react";
import { useState } from "react";

// See https://github.com/ariakit/ariakit/issues/6321
//
// PopoverArrow infers its stroke from the popover's computed styles, treating a
// box-shadow with zero offsets/blur and a positive spread (a Tailwind-style
// "ring") as the border. Both halves of that inference are broken:
// - The ring-width regex rejects any spread whose px text contains the digit 0,
//   so 10px and 0.5px rings are not detected and the arrow renders with no
//   stroke at all.
// - The ring color is never used, so even detected rings (1px) draw the arrow
//   with the popover's inherited text color instead of the ring color.
const ringColor = "rgb(59, 130, 246)";

interface RingPopoverProps {
  label: string;
  boxShadow: string;
  style?: CSSProperties;
}

function RingPopover({ label, boxShadow, style }: RingPopoverProps) {
  return (
    <Ariakit.PopoverProvider>
      <Ariakit.PopoverDisclosure>{label}</Ariakit.PopoverDisclosure>
      <Ariakit.Popover
        style={{ background: "white", padding: 16, boxShadow, ...style }}
      >
        <Ariakit.PopoverArrow className="arrow" />
        <Ariakit.PopoverHeading>{label}</Ariakit.PopoverHeading>
        <p>Popover outlined by a box-shadow ring.</p>
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}

// See https://github.com/ariakit/ariakit/issues/6320
//
// In an RTL context, a popover that resolves to a `right` placement writes
// `right: 100%` on its arrow element. Later position updates never clear that
// declaration: they only write `left`, `top`, and the new side. With both
// `left` and `right` set, RTL over-constrained absolute positioning ignores
// `left`, so the stale `right: 100%` pins the arrow to the popover's left edge,
// visually detached from the anchor.
//
// Two user-level triggers change the resolved placement while the popover is
// open:
// 1. Scrolling the container so the anchor nears its right edge, which makes
//    the popover flip above the anchor.
// 2. Clicking "Show above", which changes the `placement` prop.
function RtlPlacementPopover() {
  const [placement, setPlacement] = useState<"right" | "top">("right");
  return (
    <div dir="rtl">
      <div
        className="scroller"
        style={{
          width: 600,
          height: 400,
          overflow: "auto",
          border: "1px solid gray",
        }}
      >
        <div style={{ position: "relative", width: 1600, height: 380 }}>
          <Ariakit.PopoverProvider placement={placement}>
            <Ariakit.PopoverDisclosure
              style={{ position: "absolute", top: 280, right: 450 }}
            >
              Accept invite
            </Ariakit.PopoverDisclosure>
            <Ariakit.Popover
              flip="top bottom"
              style={{
                width: 200,
                padding: 8,
                background: "white",
                color: "black",
                border: "1px solid gray",
              }}
            >
              <Ariakit.PopoverArrow className="arrow" />
              <Ariakit.PopoverHeading>Team meeting</Ariakit.PopoverHeading>
              <p>We are going to discuss the project.</p>
              <button type="button" onClick={() => setPlacement("top")}>
                Show above
              </button>
            </Ariakit.Popover>
          </Ariakit.PopoverProvider>
        </div>
      </div>
    </div>
  );
}

// A theme switch changes the popover colors through a stylesheet, like a dark
// mode class on an ancestor, without re-rendering the popover. The light theme
// outlines the popover with a ring and the dark theme with a border, so the
// arrow must also switch between its ring and border strokes. PopoverArrow used
// to keep the colors it read when the popover mounted, so an arrow opened after
// the switch still showed the light theme.
const themeStyles = `
  .theme-switch .themed-popover {
    background-color: rgb(255, 255, 255);
    color: rgb(15, 23, 42);
    box-shadow: 0 0 0 1px rgb(59, 130, 246);
  }
  .theme-switch[data-theme="dark"] .themed-popover {
    background-color: rgb(15, 23, 42);
    color: rgb(248, 250, 252);
    border: 2px solid rgb(250, 204, 21);
    box-shadow: none;
  }
`;

function ThemeSwitchPopover() {
  const [dark, setDark] = useState(false);
  return (
    <div className="theme-switch" data-theme={dark ? "dark" : "light"}>
      <style>{themeStyles}</style>
      <label>
        <input
          type="checkbox"
          checked={dark}
          onChange={(event) => setDark(event.target.checked)}
        />
        Dark theme
      </label>
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Themed popover</Ariakit.PopoverDisclosure>
        <Ariakit.Popover className="themed-popover" style={{ padding: 16 }}>
          <Ariakit.PopoverArrow className="arrow" />
          <Ariakit.PopoverHeading>Themed popover</Ariakit.PopoverHeading>
          <p>The arrow follows the theme.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
    </div>
  );
}

// See https://github.com/ariakit/ariakit/issues/8090
//
// A tooltip near the side of the viewport slides to stay inside it, and its
// arrow moves toward a corner to keep pointing at the anchor. The default
// `arrowPadding` used to be 4px whatever the corner radius, so on a pill-shaped
// tooltip the arrow hung under the curved end instead of sitting on the
// straight bottom side. The shape changes while the tooltip is closed, so the
// arrow must follow the corner radius of each opening.
type TooltipShape = "pill" | "square" | "bubble";

const tooltipShapes: Record<
  TooltipShape,
  { label: string; borderRadius: CSSProperties["borderRadius"] }
> = {
  pill: { label: "Pill", borderRadius: 9999 },
  square: { label: "Square", borderRadius: 0 },
  // A speech bubble with a sharp corner next to the arrow. Only the corners on
  // the arrow side count, and each end of that side counts on its own, so the
  // arrow can move up to the sharp corner.
  bubble: { label: "Bubble", borderRadius: "18px 18px 18px 0" },
};

function EdgeTooltip() {
  const [shape, setShape] = useState<TooltipShape>("pill");
  const [zeroPadding, setZeroPadding] = useState(false);
  return (
    <div
      // Pin the anchor 4px from the left side of the viewport, like the issue's
      // screenshot, so the tooltip above it must slide to stay inside.
      style={{
        position: "fixed",
        left: 4,
        bottom: 4,
        display: "flex",
        alignItems: "center",
        gap: 16,
      }}
    >
      <Ariakit.TooltipProvider>
        <Ariakit.TooltipAnchor
          render={
            <button
              type="button"
              aria-label="Star"
              style={{ width: 24, height: 24, padding: 0 }}
            />
          }
        >
          ★
        </Ariakit.TooltipAnchor>
        <Ariakit.Tooltip
          // An explicit arrowPadding takes precedence over the corner radius.
          arrowPadding={zeroPadding ? 0 : undefined}
          style={{
            padding: "8px 12px",
            lineHeight: "20px",
            background: "rgb(15, 23, 42)",
            color: "rgb(248, 250, 252)",
            borderRadius: tooltipShapes[shape].borderRadius,
          }}
        >
          <Ariakit.TooltipArrow className="arrow" />
          Add to favorites
        </Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
      <div
        role="radiogroup"
        aria-label="Tooltip shape"
        style={{ display: "flex", gap: 8 }}
      >
        {(["pill", "square", "bubble"] as const).map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="tooltip-shape"
              value={value}
              checked={shape === value}
              onChange={() => setShape(value)}
            />
            {tooltipShapes[value].label}
          </label>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={zeroPadding}
          onChange={(event) => setZeroPadding(event.target.checked)}
        />
        Zero arrow padding
      </label>
    </div>
  );
}

// See https://github.com/ariakit/ariakit/issues/8090
//
// The arrow on a vertical side must keep off the vertical extent of the corner
// radius, and the arrow on a horizontal side off its horizontal extent. The
// top-left corner, which the arrow slides toward on either placement, is 8px
// wide and 20px tall, so it tells the two apart. The other corners are square,
// so reading any of them would leave the arrow at the 4px minimum.
type SidePlacement = "right" | "bottom";

const sidePlacements: Record<SidePlacement, string> = {
  right: "Right",
  bottom: "Below",
};

function SidePopover() {
  const [placement, setPlacement] = useState<SidePlacement>("right");
  return (
    <div
      // Pin the anchor 4px from the top-left corner of the viewport, so the
      // popover must slide to stay inside it on either placement.
      style={{
        position: "fixed",
        left: 4,
        top: 4,
        display: "flex",
        alignItems: "center",
        gap: 16,
      }}
    >
      <Ariakit.PopoverProvider placement={placement}>
        <Ariakit.PopoverDisclosure
          aria-label="Filters"
          style={{ width: 24, height: 24, padding: 0 }}
        >
          ⚙
        </Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          style={{
            width: 200,
            padding: 16,
            background: "rgb(15, 23, 42)",
            color: "rgb(248, 250, 252)",
            borderRadius: "8px 0 0 0 / 20px 0 0 0",
          }}
        >
          <Ariakit.PopoverArrow className="arrow" />
          <Ariakit.PopoverHeading>Filters</Ariakit.PopoverHeading>
          <p>Show only the items that match.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <div
        role="radiogroup"
        aria-label="Filters placement"
        style={{ display: "flex", gap: 8 }}
      >
        {(["right", "bottom"] as const).map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="filters-placement"
              value={value}
              checked={placement === value}
              onChange={() => setPlacement(value)}
            />
            {sidePlacements[value]}
          </label>
        ))}
      </div>
    </div>
  );
}

// PopoverArrow doesn't read the popover colors while the popover is closed and
// hidden. The alwaysVisible and hidden props can show a popover that never
// opened, without a change of its open state, and the arrow must take the
// colors then.
function PinnedPopover() {
  const [pinned, setPinned] = useState(false);
  const [unhidden, setUnhidden] = useState(false);
  return (
    <div>
      <label>
        <input
          type="checkbox"
          checked={pinned}
          onChange={(event) => setPinned(event.target.checked)}
        />
        Pin shortcuts
      </label>
      <label>
        <input
          type="checkbox"
          checked={unhidden}
          onChange={(event) => setUnhidden(event.target.checked)}
        />
        Unhide shortcuts
      </label>
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Shortcuts</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          alwaysVisible={pinned}
          hidden={unhidden ? false : undefined}
          style={{
            padding: 16,
            background: "rgb(15, 23, 42)",
            color: "rgb(248, 250, 252)",
            border: "2px solid rgb(250, 204, 21)",
          }}
        >
          <Ariakit.PopoverArrow className="arrow" />
          <Ariakit.PopoverHeading>Shortcuts</Ariakit.PopoverHeading>
          <p>Press K to search.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
    </div>
  );
}

export default function Example() {
  return (
    <>
      <RtlPlacementPopover />
      <ThemeSwitchPopover />
      <PinnedPopover />
      <div style={{ display: "flex", gap: 16, padding: 64 }}>
        <RingPopover label="Thin ring" boxShadow={`0 0 0 1px ${ringColor}`} />
        <RingPopover label="Thick ring" boxShadow={`0 0 0 10px ${ringColor}`} />
        <RingPopover
          label="Fractional ring"
          boxShadow={`0 0 0 0.5px ${ringColor}`}
        />
        {/* Tailwind v3 ring utilities emit zero-spread placeholder shadows
            around the actual ring, plus a regular drop shadow after it. The
            placeholders must be skipped, and the ring color must not be
            confused by the commas inside color functions. */}
        <RingPopover
          label="Tailwind ring"
          boxShadow={`0 0 0 0px rgba(255, 255, 255, 0), 0 0 0 3px ${ringColor}, 0 1px 2px 0 rgba(0, 0, 0, 0.3)`}
        />
        {/* Inset rings hug the popover edge like a border, so the arrow must
            draw them too, and the inset keyword must not leak into the
            inferred ring color. */}
        <RingPopover
          label="Inset ring"
          boxShadow={`inset 0 0 0 2px ${ringColor}`}
        />
        {/* A ring with an omitted color defaults to currentColor, so the arrow
            stroke must follow the popover's text color, not its border color,
            which is set to a different color here to tell the two apart. */}
        <RingPopover
          label="Current color ring"
          boxShadow="0 0 0 2px"
          style={{
            color: "rgb(220, 38, 38)",
            borderColor: "rgb(22, 163, 74)",
          }}
        />
      </div>
      <EdgeTooltip />
      <SidePopover />
    </>
  );
}
