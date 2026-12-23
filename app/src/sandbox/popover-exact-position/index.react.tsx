import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { popover } from "@ariakit/ui/styles/popover";
import type { CSSProperties } from "react";
import { useCallback, useState } from "react";
import { createPortal } from "react-dom";

type Placement = NonNullable<ak.PopoverProviderProps["placement"]>;

const placements: Placement[] = [
  "top",
  "top-start",
  "top-end",
  "right",
  "right-start",
  "right-end",
  "bottom",
  "bottom-start",
  "bottom-end",
  "left",
  "left-start",
  "left-end",
];

// The tests compute the position of each popover from the pixels in this file,
// so no size or offset here depends on a font or on the root font size.
const anchorSize = { width: 120, height: 80 };
const popoverSize = { width: 200, height: 100 };
const gutter = 8;

interface PositionedPopoverProps extends Pick<
  ak.PopoverProps,
  "fixed" | "portal"
> {
  label: string;
  left: number;
  top: number;
  placement?: Placement;
}

/** A popover whose anchor is at a pixel of its containing block. */
function PositionedPopover({
  label,
  left,
  top,
  placement = "bottom",
  ...props
}: PositionedPopoverProps) {
  return (
    <ak.PopoverProvider placement={placement}>
      <ak.PopoverDisclosure
        {...button.jsx({
          $border: true,
          // The press effect scales the button, and the anchor with it.
          $active: false,
          className: "absolute",
          style: { ...anchorSize, left, top },
        })}
      >
        {label}
      </ak.PopoverDisclosure>
      <ak.Popover
        {...props}
        aria-label={`${label} details`}
        gutter={gutter}
        {...popover.jsx({ className: "transition-none", style: popoverSize })}
      >
        Details
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

interface PlacementSelectProps {
  value: Placement;
  onChange: (placement: Placement) => void;
}

function PlacementSelect({ value, onChange }: PlacementSelectProps) {
  return (
    <label className="absolute top-2 right-2">
      Placement{" "}
      <select
        value={value}
        onChange={(event) => {
          const { value } = event.target;
          const nextPlacement = placements.find((item) => item === value);
          if (!nextPlacement) return;
          onChange(nextPlacement);
        }}
      >
        {placements.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
    </label>
  );
}

function Placements() {
  const [placement, setPlacement] = useState<Placement>("bottom");
  return (
    <>
      <PlacementSelect value={placement} onChange={setPlacement} />
      <PositionedPopover
        label="Anchor"
        left={400}
        top={300}
        placement={placement}
      />
    </>
  );
}

function ViewportEdges() {
  return (
    <>
      <PositionedPopover label="Top edge" left={580} top={40} placement="top" />
      <PositionedPopover
        label="Right edge"
        left={1120}
        top={320}
        placement="right"
      />
      <PositionedPopover
        label="Bottom edge"
        left={580}
        top={600}
        placement="bottom"
      />
      <PositionedPopover
        label="Left edge"
        left={40}
        top={320}
        placement="left"
      />
      <PositionedPopover
        label="Bottom right corner"
        left={1120}
        top={600}
        placement="bottom-start"
      />
      <PositionedPopover
        label="Cut off"
        left={-80}
        top={480}
        placement="bottom"
      />
    </>
  );
}

function ContextMenu() {
  const [placement, setPlacement] = useState<Placement>("bottom-start");
  const [arrow, setArrow] = useState(false);
  const [anchorRect, setAnchorRect] = useState({ x: 0, y: 0 });
  const menu = ak.useMenuStore({ placement });
  return (
    <>
      <PlacementSelect value={placement} onChange={setPlacement} />
      <label className="absolute top-10 right-2">
        <input
          type="checkbox"
          checked={arrow}
          onChange={(event) => setArrow(event.target.checked)}
        />{" "}
        Arrow
      </label>
      <div
        role="region"
        aria-label="Canvas"
        className="absolute"
        style={{ left: 0, top: 100, width: 600, height: 600 }}
        onContextMenu={(event) => {
          event.preventDefault();
          setAnchorRect({ x: event.clientX, y: event.clientY });
          menu.show();
        }}
      >
        Right click here
      </div>
      <ak.Menu
        store={menu}
        aria-label="Canvas"
        getAnchorRect={() => anchorRect}
        gutter={gutter}
        arrowPadding={arrow ? 10 : undefined}
        {...popover.jsx({ className: "transition-none", style: popoverSize })}
      >
        {arrow ? <ak.MenuArrow size={20} /> : null}
        <ak.MenuItem>Copy</ak.MenuItem>
        <ak.MenuItem>Paste</ak.MenuItem>
      </ak.Menu>
    </>
  );
}

// Hidden scrollbars keep the client size of a scroller the same on each
// platform.
const scrollerClass = "absolute overflow-auto [scrollbar-width:none]";

function NestedScrollers() {
  return (
    <div
      role="region"
      aria-label="Outer scroller"
      tabIndex={0}
      className={scrollerClass}
      style={{
        left: 100,
        top: 40,
        width: 700,
        height: 500,
        border: "10px solid",
      }}
    >
      <div style={{ width: 1200, height: 1200 }}>
        <div
          role="region"
          aria-label="Inner scroller"
          tabIndex={0}
          className={scrollerClass}
          style={{
            left: 50,
            top: 60,
            width: 600,
            height: 600,
            border: "6px solid",
          }}
        >
          <div style={{ width: 1000, height: 1000 }}>
            <PositionedPopover label="In scroller" left={200} top={280} />
            <PositionedPopover label="In portal" left={400} top={280} portal />
          </div>
        </div>
      </div>
    </div>
  );
}

function ScrolledPage() {
  return (
    <>
      {/* Larger than the viewport, so the page scrolls on both axes. */}
      <div
        className="absolute top-0 left-0"
        style={{ width: 2000, height: 2400 }}
      />
      <PositionedPopover label="Absolute" left={700} top={900} />
      <PositionedPopover label="Fixed" left={900} top={900} fixed />
    </>
  );
}

function Frame() {
  const [frameBody, setFrameBody] = useState<HTMLElement | null>(null);

  const setFrame = useCallback((element: HTMLIFrameElement | null) => {
    setFrameBody(element?.contentDocument?.body ?? null);
  }, []);

  // The styles of the page don't reach into the frame.
  const anchorStyle: CSSProperties = {
    ...anchorSize,
    position: "absolute",
    left: 100,
    top: 80,
    margin: 0,
    boxSizing: "border-box",
  };

  return (
    <ak.PopoverProvider placement="bottom-start">
      <iframe
        ref={setFrame}
        title="Embedded page"
        className="absolute"
        style={{
          left: 300,
          top: 150,
          width: 400,
          height: 250,
          border: "5px solid",
          padding: 10,
        }}
      />
      {frameBody
        ? createPortal(
            // Taller than the frame, so its page scrolls.
            <div style={{ height: 1000 }}>
              <ak.PopoverDisclosure style={anchorStyle}>
                In frame
              </ak.PopoverDisclosure>
            </div>,
            frameBody,
          )
        : null}
      <ak.Popover
        aria-label="In frame details"
        gutter={gutter}
        {...popover.jsx({ className: "transition-none", style: popoverSize })}
      >
        Details
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

function GrowingContent() {
  const [messages, setMessages] = useState(["Message 1"]);
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure
        {...button.jsx({
          $border: true,
          $active: false,
          className: "absolute",
          style: { ...anchorSize, left: 580, top: 400 },
        })}
      >
        Messages
      </ak.PopoverDisclosure>
      <ak.Popover
        aria-label="Messages"
        gutter={gutter}
        {...popover.jsx({
          $border: false,
          $p: 0,
          className: "overflow-y-auto transition-none [scrollbar-width:none]",
          style: {
            width: 200,
            // The popover shows at least 240px of a long list, and more where
            // it fits. The limit follows the side of the popover, so a flip
            // also changes the size.
            maxHeight: "max(240px, var(--popover-available-height, 100vh))",
          },
        })}
      >
        <ak.Button
          {...button.jsx({
            $active: false,
            className: "w-full",
            style: { height: 40 },
          })}
          onClick={() => {
            setMessages([...messages, `Message ${messages.length + 1}`]);
          }}
        >
          Load more
        </ak.Button>
        <ul>
          {messages.map((message) => (
            <li key={message} style={{ height: 60 }}>
              {message}
            </li>
          ))}
        </ul>
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

const layouts = {
  Placements,
  "Viewport edges": ViewportEdges,
  "Context menu": ContextMenu,
  "Nested scrollers": NestedScrollers,
  "Scrolled page": ScrolledPage,
  Frame,
  "Growing content": GrowingContent,
};

type LayoutName = keyof typeof layouts;

function isLayoutName(name: string): name is LayoutName {
  return Object.hasOwn(layouts, name);
}

export default function Example() {
  const [name, setName] = useState<LayoutName>("Placements");
  const Layout = layouts[name];
  return (
    <>
      <label className="absolute top-2 left-2">
        Layout{" "}
        <select
          value={name}
          onChange={(event) => {
            const { value } = event.target;
            if (!isLayoutName(value)) return;
            setName(value);
          }}
        >
          {Object.keys(layouts).map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <Layout />
    </>
  );
}
