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
  "fixed" | "portal" | "wrapperProps"
> {
  label: string;
  left: number;
  top: number;
  placement?: Placement;
  anchorStyle?: CSSProperties;
}

/** A popover whose anchor is at a pixel of its containing block. */
function PositionedPopover({
  label,
  left,
  top,
  placement = "bottom",
  anchorStyle,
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
          style: { ...anchorSize, left, top, ...anchorStyle },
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

function LimitedSize() {
  return (
    <>
      <ak.PopoverProvider placement="bottom-start">
        <ak.PopoverDisclosure
          aria-label="Help"
          {...button.jsx({
            $active: false,
            $p: 0,
            className: "absolute",
            style: { width: 24, height: 24, left: 400, top: 300 },
          })}
        >
          ?
        </ak.PopoverDisclosure>
        <ak.Popover
          aria-label="Help details"
          gutter={gutter}
          arrowPadding={10}
          {...popover.jsx({
            $border: false,
            $p: 0,
            className: "transition-none",
            style: { width: 200 },
          })}
        >
          <ak.PopoverArrow size={20} />
          <div
            className="overflow-y-auto"
            style={{ maxHeight: "var(--popover-available-height)" }}
          >
            <div style={{ height: 1000 }}>Details</div>
          </div>
        </ak.Popover>
      </ak.PopoverProvider>
      <ak.PopoverProvider placement="bottom-start">
        <ak.PopoverDisclosure
          {...button.jsx({
            $border: true,
            $active: false,
            className: "absolute",
            style: { ...anchorSize, left: 900, top: 300 },
          })}
        >
          Same width
        </ak.PopoverDisclosure>
        <ak.Popover
          aria-label="Same width details"
          gutter={gutter}
          flip="left-start"
          sameWidth
          {...popover.jsx({
            $border: false,
            $p: 0,
            className: "transition-none",
          })}
        >
          {/* As wide as its text wants to be, until the popover limits it. */}
          <div style={{ width: 400, maxWidth: "100%", height: 100 }}>
            Details
          </div>
        </ak.Popover>
      </ak.PopoverProvider>
    </>
  );
}

interface InnerPopoverProps extends Pick<
  ak.PopoverProps,
  "children" | "getAnchorRect" | "render"
> {
  label: string;
  left: number;
  borderWidth: CSSProperties["borderWidth"];
}

/** A popover that starts and ends inside the border of its anchor. */
function InnerPopover({
  label,
  left,
  borderWidth,
  children = "Details",
  ...props
}: InnerPopoverProps) {
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure
        {...button.jsx({
          $border: false,
          $active: false,
          className: "absolute",
          style: { ...anchorSize, left, top: 300, borderWidth },
        })}
      >
        {label}
      </ak.PopoverDisclosure>
      <ak.Popover
        {...props}
        aria-label={`${label} details`}
        gutter={gutter}
        sameWidth
        {...popover.jsx({
          $border: false,
          $p: 0,
          className: "transition-none",
          style: {
            height: popoverSize.height,
            marginInline: "var(--popover-anchor-border-width)",
          },
        })}
      >
        {children}
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

function AnchorBorders() {
  const [bordered, setBordered] = useState(false);
  return (
    <>
      <InnerPopover
        label="Optional border"
        left={200}
        borderWidth={bordered ? 3 : 0}
      >
        <label>
          <input
            type="checkbox"
            checked={bordered}
            onChange={(event) => setBordered(event.target.checked)}
          />{" "}
          Border
        </label>
      </InnerPopover>
      <InnerPopover
        label="One side"
        left={500}
        borderWidth="0 5px 0 0"
        render={<section data-placement="below" />}
      />
      <InnerPopover
        label="Custom rect"
        left={800}
        borderWidth={3}
        getAnchorRect={(anchor) => anchor?.getBoundingClientRect() ?? null}
        // The real placement replaces a value of the app, here and on the
        // element of the popover above.
        data-placement="below"
      />
    </>
  );
}

interface ContentPopoverProps extends Pick<
  ak.PopoverProps,
  "portal" | "sameWidth"
> {
  label: string;
  left: number;
  top?: number;
  /** React 18 adds a unit to a number. */
  scale?: string;
  placement?: Placement;
}

/** A popover whose content lines up with what's inside the anchor's border. */
function ContentPopover({
  label,
  left,
  top = 300,
  scale,
  placement = "bottom-start",
  portal,
  sameWidth,
}: ContentPopoverProps) {
  return (
    <ak.PopoverProvider placement={placement}>
      <ak.PopoverDisclosure
        {...button.jsx({
          $border: false,
          $active: false,
          className: "absolute",
          style: { ...anchorSize, left, top, scale, borderWidth: 3 },
        })}
      >
        {label}
      </ak.PopoverDisclosure>
      <ak.Popover
        aria-label={`${label} details`}
        gutter={gutter}
        shift="content"
        portal={portal}
        sameWidth={sameWidth}
        {...popover.jsx({
          $border: false,
          className: "transition-none",
          style: {
            ...popoverSize,
            width: sameWidth ? undefined : popoverSize.width,
            borderWidth: 2,
            // Each side has its own padding, so a mixed up side shows.
            padding: "10px 12px 14px 16px",
          },
        })}
      >
        Details
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

function ContentShift() {
  const [placement, setPlacement] = useState<Placement>("bottom-start");
  return (
    <>
      <PlacementSelect value={placement} onChange={setPlacement} />
      <ContentPopover label="Anchor" left={400} placement={placement} />
      <ContentPopover label="Near the edge" left={10} />
      <ContentPopover label="Same width" left={800} sameWidth />
      <ContentPopover label="Shrunk" left={1050} scale="0.5" sameWidth />
    </>
  );
}

/** A canvas at twice its size, such as in a design tool. */
function LargeCanvas() {
  const position: CSSProperties = {
    ...anchorSize,
    position: "absolute",
    top: 100,
  };
  return (
    <>
      <div
        style={{
          ...position,
          left: 200,
          // React 18 adds a unit to a number.
          scale: "2",
          transformOrigin: "0 0",
        }}
      >
        <ContentPopover label="Scaled" left={0} top={0} portal sameWidth />
      </div>
      <div style={{ ...position, left: 350, top: 50, zoom: 2 }}>
        <ContentPopover label="Zoomed" left={0} top={0} portal sameWidth />
      </div>
      <div
        style={{
          ...position,
          left: 1000,
          scale: "2",
          transformOrigin: "0 0",
        }}
      >
        <ContentPopover label="Inside" left={0} top={0} sameWidth />
      </div>
      <div style={{ ...position, top: 500, left: 200, scale: "0.98" }}>
        <ContentPopover label="Pressed" left={0} top={0} portal />
      </div>
      <div style={{ ...position, top: 500, left: 600, rotate: "90deg" }}>
        <ContentPopover label="Turned" left={0} top={0} portal />
      </div>
    </>
  );
}

function InlinePopover() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure
        {...button.jsx({
          $border: true,
          $active: false,
          className: "absolute",
          style: { ...anchorSize, left: 400, top: 300 },
        })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <ak.Popover render={<span />} aria-label="Anchor details" gutter={gutter}>
        <ak.PopoverArrow size={20} className="arrow" />
        <span className="inline-block" style={popoverSize}>
          Details
        </span>
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

function MovedWrapper() {
  return (
    <PositionedPopover
      label="Anchor"
      left={400}
      top={300}
      wrapperProps={{
        style: {
          marginTop: 12,
          translate: "calc(min(5%, 40px) - 4px) 10px",
        },
      }}
    />
  );
}

function ZoomedPage() {
  return (
    // A setting for a larger text size, for example.
    <div style={{ marginLeft: 40 }}>
      <main style={{ zoom: 1.25 }}>
        <PositionedPopover
          label="Anchor"
          left={400}
          top={200}
          wrapperProps={{
            className: "transition-[scale] duration-100 starting:scale-95",
          }}
        />
      </main>
    </div>
  );
}

function RowMenu() {
  return (
    <table
      className="absolute border-collapse"
      style={{ left: 600, top: 380, border: "3px solid" }}
    >
      <tbody>
        <tr>
          <td
            className="relative"
            style={{
              // The computed width then leaves out the borders, which the cell
              // shares with the table.
              boxSizing: "content-box",
              width: 136,
              height: 96,
              border: "9px solid",
            }}
          >
            <PositionedPopover label="Cell" left={8} top={8} />
          </td>
        </tr>
      </tbody>
    </table>
  );
}

interface InlineTextProps {
  label: string;
  style: CSSProperties;
  textStyle: CSSProperties;
  fixed?: boolean;
}

// WebKit rounds the offset size of inline text outward. This font makes it more
// than 1px larger than the text, whatever the font of the app is.
const inlineFont = "16px / 1.5 Georgia, serif";

// React 18 adds a unit to a number.
const scaledStyle: CSSProperties = { scale: "1.5", transformOrigin: "0 0" };

function InlineText({ label, style, textStyle, fixed }: InlineTextProps) {
  return (
    <div className="absolute" style={{ font: inlineFont, ...style }}>
      <span style={textStyle}>
        Text with a popover
        <PositionedPopover label={label} left={0} top={40} fixed={fixed} />
      </span>
    </div>
  );
}

function InlineTexts() {
  const shadow = { filter: "drop-shadow(0 1px 1px gray)" };
  return (
    <>
      <InlineText
        label="In filtered text"
        style={{ left: 700, top: 100.5 }}
        textStyle={shadow}
        fixed
      />
      <InlineText
        label="In scaled text"
        style={{ ...scaledStyle, left: 100, top: 100.5 }}
        textStyle={shadow}
        fixed
      />
      <InlineText
        label="In zoomed text"
        style={{ left: 320, top: 320, zoom: 1.25 }}
        textStyle={shadow}
        fixed
      />
      <InlineText
        label="In relative text"
        style={{ left: 1000, top: 100.5 }}
        textStyle={{ position: "relative" }}
      />
      <InlineText
        label="In enlarged text"
        style={{ left: 1000, top: 380.5 }}
        textStyle={{ position: "relative", zoom: 1.25 }}
      />
    </>
  );
}

function EmptyBlocks() {
  const style = { ...scaledStyle, top: 100.5 };
  const textStyle: CSSProperties = {
    position: "relative",
    whiteSpace: "nowrap",
  };
  return (
    <>
      <InlineText
        label="Without height"
        style={{ ...style, left: 100, height: 0 }}
        textStyle={textStyle}
      />
      <InlineText
        label="Without width"
        style={{ ...style, left: 500, width: 0 }}
        textStyle={textStyle}
      />
      <InlineText
        label="Without size"
        style={{ ...style, left: 900, width: 0, height: 0 }}
        textStyle={textStyle}
      />
    </>
  );
}

function StretchedBlocks() {
  const style: CSSProperties = {
    ...scaledStyle,
    position: "absolute",
    top: 100,
  };
  return (
    <>
      <div
        style={{ ...style, left: 100, width: 100, height: 0, scale: "1.5 1" }}
      >
        <PositionedPopover label="Wide block" left={0} top={40} />
      </div>
      <div
        style={{ ...style, left: 700, width: 0, height: 100, scale: "1 1.5" }}
      >
        <PositionedPopover label="Tall block" left={0} top={40} />
      </div>
    </>
  );
}

function TiltedBlock() {
  return (
    <div
      className="absolute"
      style={{
        left: 300,
        top: 20,
        width: 600,
        height: 500,
        transform: "perspective(1000px) rotateX(10deg)",
      }}
    >
      <PositionedPopover label="In tilted block" left={240} top={380} />
    </div>
  );
}

/** Anchors with a transform of their own, such as a card that shrinks. */
function TransformedAnchors() {
  return (
    <>
      <PositionedPopover
        label="Shrunk"
        left={100}
        top={100}
        anchorStyle={{ scale: "0.5 0.75", transformOrigin: "0 100%" }}
      />
      <PositionedPopover
        label="Shrunk by transform"
        left={400}
        top={100}
        anchorStyle={{ transform: "translate(20px, 10px) scale(0.5)" }}
      />
      <PositionedPopover
        label="Enlarged"
        left={700}
        top={100}
        anchorStyle={{ scale: "1.5" }}
      />
      <PositionedPopover
        label="Moved"
        left={1000}
        top={100}
        anchorStyle={{ translate: "20px 10px" }}
      />
      <div
        className="absolute origin-top-left"
        style={{ left: 100, top: 400, width: 300, height: 100, scale: "1.5" }}
      >
        <PositionedPopover
          label="Shrunk in enlarged block"
          left={100}
          top={0}
          anchorStyle={{ scale: "0.5" }}
        />
      </div>
      <div className="absolute" style={{ left: 100, top: 250 }}>
        <div className="relative" style={{ zoom: 1.25 }}>
          <PositionedPopover
            label="Shrunk in zoomed block"
            left={0}
            top={0}
            anchorStyle={{ scale: "0.5" }}
          />
        </div>
      </div>
      <PositionedPopover
        label="Shrunk with its translation"
        left={500}
        top={400}
        anchorStyle={{ scale: "0.5", transform: "translate(20px, 10px)" }}
      />
      <PositionedPopover
        label="Turned"
        left={700}
        top={400}
        anchorStyle={{ rotate: "90deg", scale: "0.5" }}
      />
      <ak.PopoverProvider placement="bottom">
        <div className="absolute" style={{ left: 1000, top: 400 }}>
          {/* A transform has no effect on inline text. */}
          <ak.PopoverDisclosure
            render={<span />}
            style={{ display: "inline", scale: "0.5" }}
          >
            Inline text
          </ak.PopoverDisclosure>
        </div>
        <ak.Popover
          aria-label="Inline text details"
          gutter={gutter}
          {...popover.jsx({ className: "transition-none", style: popoverSize })}
        >
          Details
        </ak.Popover>
      </ak.PopoverProvider>
    </>
  );
}

function Ruby() {
  return (
    <div
      className="absolute"
      style={{ font: inlineFont, left: 400, top: 100.5, width: 200 }}
    >
      {/* It starts in the middle of a line and wraps between the words. */}
      Some words first{" "}
      <ruby lang="ja">
        漢字<rt>kanji</rt>
        <span className="relative">
          漢字
          <PositionedPopover label="In ruby" left={0} top={40} />
        </span>
        <rt>kanjikanji</rt>
        漢字漢字漢<rt>kanji</rt>
        漢字漢字<rt>kanji</rt>
      </ruby>
    </div>
  );
}

interface ColumnsProps {
  blockStyle?: CSSProperties;
  textStyle?: CSSProperties;
}

function Columns({
  blockStyle,
  textStyle = { position: "relative" },
}: ColumnsProps) {
  return (
    <div
      // Without this fill, the columns are too short for the scaled popover.
      className="absolute columns-2 [column-fill:auto]"
      style={{
        font: inlineFont,
        left: 400,
        top: 100.5,
        width: 610,
        height: 400,
      }}
    >
      {/* Taller than a column, so it continues in the next one. */}
      <div style={blockStyle}>
        <span style={textStyle}>
          Text in columns
          <PositionedPopover label="In columns" left={0} top={40} />
        </span>
        <div style={{ height: 600 }} />
      </div>
    </div>
  );
}

function ScaledColumns() {
  return <Columns blockStyle={scaledStyle} />;
}

function WideColumns() {
  return <Columns blockStyle={{ ...scaledStyle, scale: "1.5 1" }} />;
}

function TallColumns() {
  return <Columns blockStyle={{ ...scaledStyle, scale: "1 1.5" }} />;
}

/** The block contains the popover here, because its text isn't positioned. */
function BlockColumns() {
  return (
    <Columns
      // Firefox misplaces the popover when this block scales the x axis.
      blockStyle={{ ...scaledStyle, scale: "1 1.5" }}
      textStyle={{ position: "static" }}
    />
  );
}

function VerticalColumns() {
  return (
    <div
      className="absolute columns-2 [column-fill:auto]"
      style={{
        font: inlineFont,
        writingMode: "vertical-rl",
        left: 400,
        top: 40,
        width: 400,
        height: 610,
      }}
    >
      {/* It moves the text near the end of the first column. */}
      <div style={{ width: 240 }} />
      <div>
        <span className="relative">
          Text in columns
          <PositionedPopover label="In columns" left={0} top={40} />
        </span>
      </div>
      {/* It continues in the second column. */}
      <div style={{ width: 600 }} />
    </div>
  );
}

function Containers() {
  const attach = (element: HTMLElement | null) => {
    if (!element || element.shadowRoot) return;
    const shadowRoot = element.attachShadow({ mode: "open" });
    shadowRoot.innerHTML = `
      <div style="position: relative; height: 250px; border: 5px solid">
        <slot></slot>
      </div>
    `;
  };
  return (
    <>
      <div
        style={{
          contentVisibility: "auto",
          boxSizing: "border-box",
          width: 500,
          height: 300,
          marginLeft: 200,
          border: "10px solid",
        }}
      >
        <PositionedPopover label="Contained" left={150} top={60} />
        <PositionedPopover label="Fixed inside" left={350} top={60} fixed />
      </div>
      <div ref={attach} style={{ width: 500, marginLeft: 600 }}>
        <PositionedPopover label="Slotted" left={150} top={60} />
      </div>
    </>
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
  "Limited size": LimitedSize,
  "Anchor borders": AnchorBorders,
  "Content shift": ContentShift,
  "Large canvas": LargeCanvas,
  "Inline popover": InlinePopover,
  "Moved wrapper": MovedWrapper,
  "Zoomed page": ZoomedPage,
  Containers,
  "Row menu": RowMenu,
  "Inline text": InlineTexts,
  Columns,
  "Scaled columns": ScaledColumns,
  "Wide columns": WideColumns,
  "Tall columns": TallColumns,
  "Block columns": BlockColumns,
  "Vertical columns": VerticalColumns,
  "Empty blocks": EmptyBlocks,
  "Stretched blocks": StretchedBlocks,
  "Tilted block": TiltedBlock,
  "Transformed anchors": TransformedAnchors,
  Ruby,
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
