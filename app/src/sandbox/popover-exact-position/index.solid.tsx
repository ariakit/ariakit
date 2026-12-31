import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import {
  popover,
  popoverDescription,
  popoverDismiss,
  popoverHeading,
} from "@ariakit/ui/styles/popover";
import { Dynamic, Portal } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, omit, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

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
const anchorSize = { width: "120px", height: "80px" };
const popoverSize = { width: "200px", height: "100px" };
const gutter = 8;

interface PositionedPopoverProps extends Pick<
  ak.PopoverProps,
  "fixed" | "portal" | "wrapperProps"
> {
  label: string;
  left: number;
  top: number;
  placement?: Placement;
}

/** A popover whose anchor is at a pixel of its containing block. */
function PositionedPopover(props: PositionedPopoverProps) {
  return (
    <ak.PopoverProvider placement={props.placement ?? "bottom"}>
      <ak.PopoverDisclosure
        {...styles(button, {
          $border: true,
          // The press effect scales the button, and the anchor with it.
          $active: false,
          class: "absolute",
          style: {
            ...anchorSize,
            left: `${props.left}px`,
            top: `${props.top}px`,
          },
        })}
      >
        {props.label}
      </ak.PopoverDisclosure>
      <ak.Popover
        {...omit(props, "placement", "label", "left", "top")}
        aria-label={`${props.label} details`}
        gutter={gutter}
        {...styles(popover, { class: "transition-none", style: popoverSize })}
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

function PlacementSelect(props: PlacementSelectProps) {
  return (
    <label class="absolute top-2 right-2">
      Placement{" "}
      <select
        value={props.value}
        onChange={(event) => {
          const { value } = event.currentTarget;
          const nextPlacement = placements.find((item) => item === value);
          if (!nextPlacement) return;
          props.onChange(nextPlacement);
        }}
      >
        {placements.map((item) => (
          <option>{item}</option>
        ))}
      </select>
    </label>
  );
}

function Placements() {
  const [placement, setPlacement] = createSignal<Placement>("bottom");

  return (
    <>
      <PlacementSelect value={placement()} onChange={setPlacement} />
      <PositionedPopover
        label="Anchor"
        left={400}
        top={300}
        placement={placement()}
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
  const [placement, setPlacement] = createSignal<Placement>("bottom-start");
  const [arrow, setArrow] = createSignal(false);
  const [anchorRect, setAnchorRect] = createSignal({ x: 0, y: 0 });

  const menu = ak.createMenuStore({
    get placement() {
      return placement();
    },
  });

  return (
    <>
      <PlacementSelect value={placement()} onChange={setPlacement} />
      <label class="absolute top-10 right-2">
        <input
          type="checkbox"
          checked={arrow()}
          onChange={(event) => setArrow(event.currentTarget.checked)}
        />{" "}
        Arrow
      </label>
      <div
        role="region"
        aria-label="Canvas"
        class="absolute"
        style={{ left: "0px", top: "100px", width: "600px", height: "600px" }}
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
        getAnchorRect={anchorRect}
        gutter={gutter}
        arrowPadding={arrow() ? 10 : undefined}
        {...styles(popover, { class: "transition-none", style: popoverSize })}
      >
        {arrow() ? <ak.MenuArrow size={20} /> : null}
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
      tabindex={0}
      class={scrollerClass}
      style={{
        left: "100px",
        top: "40px",
        width: "700px",
        height: "500px",
        border: "10px solid",
      }}
    >
      <div style={{ width: "1200px", height: "1200px" }}>
        <div
          role="region"
          aria-label="Inner scroller"
          tabindex={0}
          class={scrollerClass}
          style={{
            left: "50px",
            top: "60px",
            width: "600px",
            height: "600px",
            border: "6px solid",
          }}
        >
          <div style={{ width: "1000px", height: "1000px" }}>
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
        class="absolute top-0 left-0"
        style={{ width: "2000px", height: "2400px" }}
      />
      <PositionedPopover label="Absolute" left={700} top={900} />
      <PositionedPopover label="Fixed" left={900} top={900} fixed />
    </>
  );
}

function Frame() {
  const [frameBody, setFrameBody] = createSignal<HTMLElement | null>(null);

  const setFrame = (element: HTMLIFrameElement) => {
    queueMicrotask(() => setFrameBody(element.contentDocument?.body ?? null));
  };

  // The styles of the page don't reach into the frame.
  const anchorStyle: JSX.CSSProperties = {
    ...anchorSize,
    position: "absolute",
    left: "100px",
    top: "80px",
    margin: "0px",
    "box-sizing": "border-box",
  };

  return (
    <ak.PopoverProvider placement="bottom-start">
      <iframe
        ref={setFrame}
        title="Embedded page"
        class="absolute"
        style={{
          left: "300px",
          top: "150px",
          width: "400px",
          height: "250px",
          border: "5px solid",
          padding: "10px",
        }}
      />
      <Show when={frameBody()} keyed>
        {(body) => (
          <Portal mount={body}>
            {/* Taller than the frame, so its page scrolls. */}
            <div style={{ height: "1000px" }}>
              <ak.PopoverDisclosure style={anchorStyle}>
                In frame
              </ak.PopoverDisclosure>
            </div>
          </Portal>
        )}
      </Show>
      <ak.Popover
        aria-label="In frame details"
        gutter={gutter}
        {...styles(popover, { class: "transition-none", style: popoverSize })}
      >
        Details
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

function GrowingContent() {
  const [messages, setMessages] = createSignal(["Message 1"]);

  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure
        {...styles(button, {
          $border: true,
          $active: false,
          class: "absolute",
          style: { ...anchorSize, left: "580px", top: "400px" },
        })}
      >
        Messages
      </ak.PopoverDisclosure>
      <ak.Popover
        aria-label="Messages"
        gutter={gutter}
        {...styles(popover, {
          $border: false,
          $p: 0,
          class: "overflow-y-auto transition-none [scrollbar-width:none]",
          style: {
            width: "200px",
            // The popover shows at least 240px of a long list, and more where
            // it fits. The limit follows the side of the popover, so a flip
            // also changes the size.
            "max-height": "max(240px, var(--popover-available-height, 100vh))",
          },
        })}
      >
        <ak.Button
          {...styles(button, {
            $active: false,
            class: "w-full",
            style: { height: "40px" },
          })}
          onClick={() => {
            setMessages((messages) => [
              ...messages,
              `Message ${messages.length + 1}`,
            ]);
          }}
        >
          Load more
        </ak.Button>
        <ul>
          {messages().map((message) => (
            <li style={{ height: "60px" }}>{message}</li>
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
          {...styles(button, {
            $active: false,
            $p: 0,
            class: "absolute",
            style: {
              width: "24px",
              height: "24px",
              left: "400px",
              top: "300px",
            },
          })}
        >
          ?
        </ak.PopoverDisclosure>
        <ak.Popover
          aria-label="Help details"
          gutter={gutter}
          arrowPadding={10}
          {...styles(popover, {
            $border: false,
            $p: 0,
            class: "transition-none",
            style: { width: "200px" },
          })}
        >
          <ak.PopoverArrow size={20} />
          <div
            class="overflow-y-auto"
            style={{ "max-height": "var(--popover-available-height)" }}
          >
            <div style={{ height: "1000px" }}>Details</div>
          </div>
        </ak.Popover>
      </ak.PopoverProvider>
      <ak.PopoverProvider placement="bottom-start">
        <ak.PopoverDisclosure
          {...styles(button, {
            $border: true,
            $active: false,
            class: "absolute",
            style: { ...anchorSize, left: "900px", top: "300px" },
          })}
        >
          Same width
        </ak.PopoverDisclosure>
        <ak.Popover
          aria-label="Same width details"
          gutter={gutter}
          flip="left-start"
          sameWidth
          {...styles(popover, {
            $border: false,
            $p: 0,
            class: "transition-none",
          })}
        >
          {/* As wide as its text wants to be, until the popover limits it. */}
          <div style={{ width: "400px", "max-width": "100%", height: "100px" }}>
            Details
          </div>
        </ak.Popover>
      </ak.PopoverProvider>
    </>
  );
}

function SelectionDetails() {
  const [fit, setFit] = createSignal(true);
  const selection = { x: 120, y: 100, width: 240, height: 40 };

  return (
    <ak.PopoverProvider placement="bottom">
      <div class="fixed top-[100px] left-[120px] h-[40px] w-[240px] border">
        Selected time slot
      </div>
      <ak.PopoverDisclosure
        {...styles(button, { class: "fixed top-12 left-2" })}
      >
        Selected event
        <ak.PopoverDisclosureArrow />
      </ak.PopoverDisclosure>
      <ak.Popover
        {...styles(popover, { class: "grid gap-2 transition-none" })}
        unmountOnHide
        fixed
        getAnchorRect={() => selection}
        wrapperProps={{ style: { width: "320px", "max-height": "240px" } }}
        sameWidth={fit()}
        fitViewport={fit()}
        overflowPadding={fit() ? { left: 12, right: 16 } : { left: 24 }}
        gutter={4}
      >
        <ak.PopoverArrow size={20} />
        <ak.PopoverHeading {...styles(popoverHeading)}>
          Design review
        </ak.PopoverHeading>
        <ak.PopoverDescription {...styles(popoverDescription)}>
          Friday at noon
        </ak.PopoverDescription>
        <ak.PopoverDismiss {...styles(popoverDismiss)}>Close</ak.PopoverDismiss>
        <label>
          <input
            type="checkbox"
            checked={fit()}
            onChange={() => setFit(!fit())}
          />
          Fit selection
        </label>
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

function InlinePopover() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure
        {...styles(button, {
          $border: true,
          $active: false,
          class: "absolute",
          style: { ...anchorSize, left: "400px", top: "300px" },
        })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <ak.Popover<"span">
        render={(props) => <span {...props} />}
        aria-label="Anchor details"
        gutter={gutter}
      >
        <ak.PopoverArrow size={20} class="arrow" />
        <span class="inline-block" style={popoverSize}>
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
          "margin-top": "12px",
          translate: "calc(min(5%, 40px) - 4px) 10px",
        },
      }}
    />
  );
}

function ZoomedPage() {
  return (
    // A setting for a larger text size, for example.
    <div style={{ "margin-left": "40px" }}>
      <main style={{ zoom: 1.25 }}>
        <PositionedPopover
          label="Anchor"
          left={400}
          top={200}
          wrapperProps={{
            class: "transition-[scale] duration-100 starting:scale-95",
          }}
        />
      </main>
    </div>
  );
}

function RowMenu() {
  return (
    <table
      class="absolute border-collapse"
      style={{ left: "600px", top: "380px", border: "3px solid" }}
    >
      <tbody>
        <tr>
          <td
            class="relative"
            style={{
              // The computed width then leaves out the borders, which the cell
              // shares with the table.
              "box-sizing": "content-box",
              width: "136px",
              height: "96px",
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
  style: JSX.CSSProperties;
  textStyle: JSX.CSSProperties;
  fixed?: boolean;
}

// WebKit rounds the offset size of inline text outward. This font makes it more
// than 1px larger than the text, whatever the font of the app is.
const inlineFont = "16px / 1.5 Georgia, serif";

const scaledStyle: JSX.CSSProperties = {
  scale: "1.5",
  "transform-origin": "0 0",
};

function InlineText(props: InlineTextProps) {
  return (
    <div class="absolute" style={{ font: inlineFont, ...props.style }}>
      <span style={props.textStyle}>
        Text with a popover
        <PositionedPopover
          label={props.label}
          left={0}
          top={40}
          fixed={props.fixed}
        />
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
        style={{ left: "700px", top: "100.5px" }}
        textStyle={shadow}
        fixed
      />
      <InlineText
        label="In scaled text"
        style={{ ...scaledStyle, left: "100px", top: "100.5px" }}
        textStyle={shadow}
        fixed
      />
      <InlineText
        label="In zoomed text"
        style={{ left: "320px", top: "320px", zoom: 1.25 }}
        textStyle={shadow}
        fixed
      />
      <InlineText
        label="In relative text"
        style={{ left: "1000px", top: "100.5px" }}
        textStyle={{ position: "relative" }}
      />
      <InlineText
        label="In enlarged text"
        style={{ left: "1000px", top: "380.5px" }}
        textStyle={{ position: "relative", zoom: 1.25 }}
      />
    </>
  );
}

function EmptyBlocks() {
  const style = { ...scaledStyle, top: "100.5px" };
  const textStyle: JSX.CSSProperties = {
    position: "relative",
    "white-space": "nowrap",
  };
  return (
    <>
      <InlineText
        label="Without height"
        style={{ ...style, left: "100px", height: "0" }}
        textStyle={textStyle}
      />
      <InlineText
        label="Without width"
        style={{ ...style, left: "500px", width: "0" }}
        textStyle={textStyle}
      />
      <InlineText
        label="Without size"
        style={{ ...style, left: "900px", width: "0", height: "0" }}
        textStyle={textStyle}
      />
    </>
  );
}

function StretchedBlocks() {
  // It has no scale, because Solid keeps the value of a spread object over a
  // static one that comes after it.
  const style: JSX.CSSProperties = {
    position: "absolute",
    top: "100px",
    "transform-origin": "0 0",
  };
  return (
    <>
      <div
        style={{
          ...style,
          left: "100px",
          width: "100px",
          height: "0",
          scale: "1.5 1",
        }}
      >
        <PositionedPopover label="Wide block" left={0} top={40} />
      </div>
      <div
        style={{
          ...style,
          left: "700px",
          width: "0",
          height: "100px",
          scale: "1 1.5",
        }}
      >
        <PositionedPopover label="Tall block" left={0} top={40} />
      </div>
    </>
  );
}

function TiltedBlock() {
  return (
    <div
      class="absolute"
      style={{
        left: "300px",
        top: "20px",
        width: "600px",
        height: "500px",
        transform: "perspective(1000px) rotateX(10deg)",
      }}
    >
      <PositionedPopover label="In tilted block" left={240} top={380} />
    </div>
  );
}

function Ruby() {
  return (
    <div
      class="absolute"
      style={{
        font: inlineFont,
        left: "400px",
        top: "100.5px",
        width: "200px",
      }}
    >
      {/* It starts in the middle of a line and wraps between the words. */}
      Some words first{" "}
      <ruby lang="ja">
        漢字<rt>kanji</rt>
        <span class="relative">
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
  blockStyle?: JSX.CSSProperties;
  textStyle?: JSX.CSSProperties;
}

function Columns(props: ColumnsProps) {
  return (
    <div
      // Without this fill, the columns are too short for the scaled popover.
      class="absolute columns-2 [column-fill:auto]"
      style={{
        font: inlineFont,
        left: "400px",
        top: "100.5px",
        width: "610px",
        height: "400px",
      }}
    >
      {/* Taller than a column, so it continues in the next one. */}
      <div style={props.blockStyle}>
        <span style={props.textStyle ?? { position: "relative" }}>
          Text in columns
          <PositionedPopover label="In columns" left={0} top={40} />
        </span>
        <div style={{ height: "600px" }} />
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
      class="absolute columns-2 [column-fill:auto]"
      style={{
        font: inlineFont,
        "writing-mode": "vertical-rl",
        left: "400px",
        top: "40px",
        width: "400px",
        height: "610px",
      }}
    >
      {/* It moves the text near the end of the first column. */}
      <div style={{ width: "240px" }} />
      <div>
        <span class="relative">
          Text in columns
          <PositionedPopover label="In columns" left={0} top={40} />
        </span>
      </div>
      {/* It continues in the second column. */}
      <div style={{ width: "600px" }} />
    </div>
  );
}

function Containers() {
  const attach = (element: HTMLElement | null) => {
    if (!element) return;
    if (element.shadowRoot) return;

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
          "content-visibility": "auto",
          "box-sizing": "border-box",
          width: "500px",
          height: "300px",
          "margin-left": "200px",
          border: "10px solid",
        }}
      >
        <PositionedPopover label="Contained" left={150} top={60} />
        <PositionedPopover label="Fixed inside" left={350} top={60} fixed />
      </div>
      <div ref={attach} style={{ width: "500px", "margin-left": "600px" }}>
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
  "Selection details": SelectionDetails,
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
  Ruby,
};

type LayoutName = keyof typeof layouts;

function isLayoutName(name: string): name is LayoutName {
  return Object.hasOwn(layouts, name);
}

export default function Example() {
  const [name, setName] = createSignal<LayoutName>("Placements");

  return (
    <>
      <label class="absolute top-2 left-2">
        Layout{" "}
        <select
          value={name()}
          onChange={(event) => {
            const { value } = event.currentTarget;
            if (!isLayoutName(value)) return;
            setName(value);
          }}
        >
          {Object.keys(layouts).map((item) => (
            <option>{item}</option>
          ))}
        </select>
      </label>
      <Dynamic component={layouts[name()]} />
    </>
  );
}
