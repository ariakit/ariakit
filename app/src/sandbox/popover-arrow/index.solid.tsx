import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";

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
  style?: JSX.CSSProperties;
}

function RingPopover({ label, boxShadow, style }: RingPopoverProps) {
  return (
    <Ariakit.PopoverProvider>
      <Ariakit.PopoverDisclosure>{label}</Ariakit.PopoverDisclosure>
      <Ariakit.Popover
        style={{
          background: "white",
          padding: "16px",
          "box-shadow": boxShadow,
          ...style,
        }}
      >
        <Ariakit.PopoverArrow class="arrow" />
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
  const [placement, setPlacement] = createSignal<"right" | "top">("right");

  return (
    <div dir="rtl">
      <div
        class="scroller"
        style={{
          width: "600px",
          height: "400px",
          overflow: "auto",
          border: "1px solid gray",
        }}
      >
        <div style={{ position: "relative", width: "1600px", height: "380px" }}>
          <Ariakit.PopoverProvider placement={placement()}>
            <Ariakit.PopoverDisclosure
              style={{ position: "absolute", top: "280px", right: "450px" }}
            >
              Accept invite
            </Ariakit.PopoverDisclosure>
            <Ariakit.Popover
              flip="top bottom"
              style={{
                width: "200px",
                padding: "8px",
                background: "white",
                color: "black",
                border: "1px solid gray",
              }}
            >
              <Ariakit.PopoverArrow class="arrow" />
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
  const [dark, setDark] = createSignal(false);

  return (
    <div class="theme-switch" data-theme={dark() ? "dark" : "light"}>
      <style>{themeStyles}</style>
      <label>
        <input
          type="checkbox"
          checked={dark()}
          onChange={(event) => setDark(event.currentTarget.checked)}
        />
        Dark theme
      </label>
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Themed popover</Ariakit.PopoverDisclosure>
        <Ariakit.Popover class="themed-popover" style={{ padding: "16px" }}>
          <Ariakit.PopoverArrow class="arrow" />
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
  { label: string; borderRadius: string }
> = {
  pill: { label: "Pill", borderRadius: "9999px" },
  square: { label: "Square", borderRadius: "0px" },
  // A speech bubble with a sharp corner next to the arrow. Only the corners on
  // the arrow side count, and each end of that side counts on its own, so the
  // arrow can move up to the sharp corner.
  bubble: { label: "Bubble", borderRadius: "18px 18px 18px 0" },
};

function EdgeTooltip() {
  const [shape, setShape] = createSignal<TooltipShape>("pill");
  const [zeroPadding, setZeroPadding] = createSignal(false);

  return (
    <div
      // Pin the anchor 4px from the left side of the viewport, like the issue's
      // screenshot, so the tooltip above it must slide to stay inside.
      style={{
        position: "fixed",
        left: "4px",
        bottom: "4px",
        display: "flex",
        "align-items": "center",
        gap: "16px",
      }}
    >
      <Ariakit.TooltipProvider>
        <Ariakit.TooltipAnchor<"button">
          render={(props) => (
            <button
              {...props}
              type="button"
              aria-label="Star"
              style={{ width: "24px", height: "24px", padding: "0px" }}
            />
          )}
        >
          ★
        </Ariakit.TooltipAnchor>
        <Ariakit.Tooltip
          // An explicit arrowPadding takes precedence over the corner radius.
          arrowPadding={zeroPadding() ? 0 : undefined}
          style={{
            padding: "8px 12px",
            "line-height": "20px",
            background: "rgb(15, 23, 42)",
            color: "rgb(248, 250, 252)",
            "border-radius": tooltipShapes[shape()].borderRadius,
          }}
        >
          <Ariakit.TooltipArrow class="arrow" />
          Add to favorites
        </Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
      <div
        role="radiogroup"
        aria-label="Tooltip shape"
        style={{ display: "flex", gap: "8px" }}
      >
        {(["pill", "square", "bubble"] as const).map((value) => (
          <label>
            <input
              type="radio"
              name="tooltip-shape"
              value={value}
              checked={shape() === value}
              onChange={() => setShape(value)}
            />
            {tooltipShapes[value].label}
          </label>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={zeroPadding()}
          onChange={(event) => setZeroPadding(event.currentTarget.checked)}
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
  const [placement, setPlacement] = createSignal<SidePlacement>("right");

  return (
    <div
      // Pin the anchor 4px from the top-left corner of the viewport, so the
      // popover must slide to stay inside it on either placement.
      style={{
        position: "fixed",
        left: "4px",
        top: "4px",
        display: "flex",
        "align-items": "center",
        gap: "16px",
      }}
    >
      <Ariakit.PopoverProvider placement={placement()}>
        <Ariakit.PopoverDisclosure
          aria-label="Filters"
          style={{ width: "24px", height: "24px", padding: "0px" }}
        >
          ⚙
        </Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          style={{
            width: "200px",
            padding: "16px",
            background: "rgb(15, 23, 42)",
            color: "rgb(248, 250, 252)",
            "border-radius": "8px 0 0 0 / 20px 0 0 0",
          }}
        >
          <Ariakit.PopoverArrow class="arrow" />
          <Ariakit.PopoverHeading>Filters</Ariakit.PopoverHeading>
          <p>Show only the items that match.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <div
        role="radiogroup"
        aria-label="Filters placement"
        style={{ display: "flex", gap: "8px" }}
      >
        {(["right", "bottom"] as const).map((value) => (
          <label>
            <input
              type="radio"
              name="filters-placement"
              value={value}
              checked={placement() === value}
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
  const [pinned, setPinned] = createSignal(false);
  const [unhidden, setUnhidden] = createSignal(false);

  return (
    <div>
      <label>
        <input
          type="checkbox"
          checked={pinned()}
          onChange={(event) => setPinned(event.currentTarget.checked)}
        />
        Pin shortcuts
      </label>
      <label>
        <input
          type="checkbox"
          checked={unhidden()}
          onChange={(event) => setUnhidden(event.currentTarget.checked)}
        />
        Unhide shortcuts
      </label>
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Shortcuts</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          alwaysVisible={pinned()}
          hidden={unhidden() ? false : undefined}
          style={{
            padding: "16px",
            background: "rgb(15, 23, 42)",
            color: "rgb(248, 250, 252)",
            border: "2px solid rgb(250, 204, 21)",
          }}
        >
          <Ariakit.PopoverArrow class="arrow" />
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
      <div style={{ display: "flex", gap: "16px", padding: "64px" }}>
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
            "border-color": "rgb(22, 163, 74)",
          }}
        />
      </div>
      <EdgeTooltip />
      <SidePopover />
    </>
  );
}
