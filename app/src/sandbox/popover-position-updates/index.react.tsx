import * as ak from "@ariakit/react";
import { active } from "@ariakit/ui/styles/active";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxInput,
  comboboxItem,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";
import { popover } from "@ariakit/ui/styles/popover";
import type { CSSProperties, ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";

// The tests compute each position from the pixels in this file, so no size or
// offset here depends on a font or on the root font size.
const anchorSize = { width: 120, height: 80 };
const popoverSize = { width: 200, height: 100 };

function getAnchorProps(style?: CSSProperties) {
  return button.jsx({
    $border: true,
    // The press effect scales the button, and the anchor with it.
    $active: false,
    style: { ...anchorSize, ...style },
  });
}

/**
 * A popover that stays open while the user works on the rest of the page. The
 * focus stays on the anchor, because `hideWhenAnchorHidden` never hides a
 * popover that has the focus.
 */
function DetailsPopover({ style, ...props }: ak.PopoverProps) {
  return (
    <ak.Popover
      aria-label="Details"
      gutter={8}
      autoFocusOnShow={false}
      hideOnInteractOutside={false}
      {...props}
      {...popover.jsx({
        className: "transition-none",
        style: { ...popoverSize, ...style },
      })}
    >
      {props.children ?? "Details"}
    </ak.Popover>
  );
}

function Carousel() {
  const [index, setIndex] = useState(0);
  return (
    <ak.PopoverProvider placement="bottom">
      <button
        className="absolute top-20 left-2"
        onClick={() => setIndex(index ? 0 : 1)}
      >
        {index ? "Previous slide" : "Next slide"}
      </button>
      <div
        role="region"
        aria-label="Photos"
        className="absolute overflow-hidden"
        style={{ left: 400, top: 300, width: 300, height: 80 }}
      >
        <div
          className="flex"
          style={{ transform: `translateX(${index * -300}px)` }}
        >
          <div className="flex-none" style={{ width: 300 }}>
            <ak.PopoverDisclosure {...getAnchorProps()}>
              Photo 1
            </ak.PopoverDisclosure>
          </div>
          <div className="flex-none" style={{ width: 300 }}>
            Photo 2
          </div>
        </div>
      </div>
      <DetailsPopover portal />
    </ak.PopoverProvider>
  );
}

function Banner() {
  const [visible, setVisible] = useState(false);
  return (
    <ak.PopoverProvider placement="bottom">
      <button
        className="absolute top-20 left-2"
        onClick={() => setVisible(true)}
      >
        Show banner
      </button>
      <div className="absolute" style={{ left: 400, top: 200 }}>
        {visible ? <div style={{ height: 40 }}>New version</div> : null}
        <ak.PopoverDisclosure {...getAnchorProps()}>
          Anchor
        </ak.PopoverDisclosure>
      </div>
      <DetailsPopover />
    </ak.PopoverProvider>
  );
}

/** A web component that scrolls its children in its shadow tree. */
function ScrollPanel({ children }: { children: ReactNode }) {
  const attach = (element: HTMLElement | null) => {
    if (!element || element.shadowRoot) return;
    const shadowRoot = element.attachShadow({ mode: "open" });
    shadowRoot.innerHTML = `
      <div style="height: 300px; overflow-y: auto; scrollbar-width: none">
        <slot></slot>
      </div>
    `;
  };
  return (
    <div
      ref={attach}
      role="region"
      aria-label="Web component"
      className="absolute"
      style={{ left: 400, top: 200, width: 300 }}
    >
      {children}
    </div>
  );
}

function WebComponent() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ScrollPanel>
        <div style={{ height: 900, paddingTop: 200 }}>
          <ak.PopoverDisclosure {...getAnchorProps()}>
            Anchor
          </ak.PopoverDisclosure>
        </div>
      </ScrollPanel>
      <DetailsPopover portal />
    </ak.PopoverProvider>
  );
}

function RightToLeftBoard() {
  return (
    <>
      {/* The page is wider than the window, so it scrolls to the left. */}
      <div
        className="absolute top-0 right-0"
        style={{ width: 2400, height: 1 }}
      />
      <ak.PopoverProvider placement="bottom">
        <div
          role="region"
          aria-label="Last column"
          tabIndex={0}
          className="absolute overflow-y-auto"
          style={{ right: 2000, top: 200, width: 300, height: 200 }}
        >
          <div style={{ height: 900 }}>
            <ak.PopoverDisclosure {...getAnchorProps()}>
              Anchor
            </ak.PopoverDisclosure>
          </div>
        </div>
        <DetailsPopover portal hideWhenAnchorHidden />
      </ak.PopoverProvider>
    </>
  );
}

function AnimatedSection() {
  const [expanded, setExpanded] = useState(true);
  return (
    <ak.PopoverProvider placement="right">
      <button
        className="absolute top-20 left-2"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        Section
      </button>
      <div
        className="absolute overflow-hidden transition-[height] duration-200"
        style={{ left: 400, top: 200, height: expanded ? 100 : 0 }}
      >
        <ak.PopoverDisclosure {...getAnchorProps()}>
          Anchor
        </ak.PopoverDisclosure>
      </div>
      <DetailsPopover portal hideWhenAnchorHidden />
    </ak.PopoverProvider>
  );
}

function ScrollAwareToolbar() {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      // Without this, React would move the toolbar after the event.
      flushSync(() => setCompact(window.scrollY > 0));
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <div className="absolute top-0 left-0" style={{ height: 2400 }}>
        Article
      </div>
      <ak.PopoverProvider placement="bottom">
        <div
          role="toolbar"
          aria-label="Article"
          className="fixed"
          style={{ left: 400, top: compact ? 100 : 200 }}
        >
          <ak.PopoverDisclosure {...getAnchorProps()}>
            Anchor
          </ak.PopoverDisclosure>
        </div>
        <DetailsPopover portal fixed />
      </ak.PopoverProvider>
    </>
  );
}

function ScrollAwarePanel() {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      // Without this, React would change the panel after the event.
      flushSync(() => setCompact(window.scrollY > 0));
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <div className="absolute top-0 left-0" style={{ height: 2400 }}>
        Article
      </div>
      <ak.PopoverProvider placement="bottom">
        <div
          role="region"
          aria-label="Summary"
          className="fixed"
          style={{
            left: 400,
            top: 200,
            width: 300,
            height: 250,
            paddingLeft: 90,
            paddingTop: 120,
            overflow: compact ? "hidden" : undefined,
          }}
        >
          <ak.PopoverDisclosure {...getAnchorProps()}>
            Anchor
          </ak.PopoverDisclosure>
          <DetailsPopover />
        </div>
      </ak.PopoverProvider>
    </>
  );
}

function GrowingPanel() {
  const [open, setOpen] = useState(false);
  const [large, setLarge] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // The panel makes room for the popover one frame after the popover gets its
  // first size report, and before it gets the next one. This observer starts
  // before the one of the popover, so it also reports first.
  useLayoutEffect(() => {
    if (!open) return;
    if (!ref.current) return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      frame = requestAnimationFrame(() => {
        // Without this, React could render the panel after that frame.
        flushSync(() => setLarge(true));
      });
    });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className="absolute overflow-hidden"
      style={{
        left: 360,
        top: 200,
        width: 400,
        height: large ? 400 : 250,
        paddingLeft: 40,
      }}
    >
      <ak.PopoverProvider
        placement="bottom-start"
        open={open}
        setOpen={(open) => {
          setOpen(open);
          if (open) return;
          setLarge(false);
        }}
      >
        <ak.PopoverDisclosure {...getAnchorProps()}>
          Anchor
        </ak.PopoverDisclosure>
        <DetailsPopover
          style={{
            height: "auto",
            maxHeight: "var(--popover-available-height)",
            overflow: "hidden",
          }}
        >
          <div style={{ height: 600 }}>Details</div>
        </DetailsPopover>
      </ak.PopoverProvider>
    </div>
  );
}

function SearchForm() {
  return (
    // The browser puts each control on the form element by its name, in place of
    // the `matches` method.
    <form className="absolute" style={{ left: 400, top: 200 }}>
      <input type="hidden" name="matches" value="all" />
      <ak.PopoverProvider placement="bottom-start">
        <ak.PopoverDisclosure {...getAnchorProps()}>
          Anchor
        </ak.PopoverDisclosure>
        <DetailsPopover />
      </ak.PopoverProvider>
    </form>
  );
}

function Bookmarks() {
  const store = ak.usePopoverStore({ placement: "bottom-start" });
  const [removed, setRemoved] = useState(false);
  return (
    <>
      {removed ? null : (
        <a
          href="https://ariakit.com"
          tabIndex={0}
          {...getAnchorProps({ position: "absolute", left: 400, top: 200 })}
          onClick={(event) => {
            event.preventDefault();
            store.setAnchorElement(event.currentTarget);
            store.show();
          }}
        >
          Bookmark
        </a>
      )}
      <DetailsPopover
        store={store}
        hideWhenAnchorHidden
        style={{ height: "auto" }}
      >
        {removed ? (
          <div role="status" style={{ height: 200 }}>
            Bookmark removed
          </div>
        ) : (
          <ak.Button onClick={() => setRemoved(true)}>Remove</ak.Button>
        )}
      </DetailsPopover>
    </>
  );
}

function PointerBridge() {
  const store = ak.usePopoverStore({ placement: "bottom" });
  const placement = ak.useStoreState(store, "currentPlacement");
  return (
    <>
      <ak.PopoverDisclosure
        store={store}
        {...getAnchorProps({ position: "absolute", left: 400, top: 510 })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <DetailsPopover
        store={store}
        gutter={0}
        // The padding covers the gap below the anchor, so the pointer doesn't
        // leave the popover there. The popover fits below the anchor only
        // without it.
        wrapperProps={{
          className: "transition-transform duration-50",
          style: { paddingTop: placement === "bottom" ? 40 : undefined },
        }}
      />
    </>
  );
}

function EntryAnimation() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure
        {...getAnchorProps({ position: "absolute", left: 400, top: 200 })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <DetailsPopover
        unmountOnHide
        // These utilities set the `translate`, `scale`, and `rotate`
        // properties, which work together with the transform that positions
        // this element. Between a percentage and a length, `translate` is a sum
        // of both.
        wrapperProps={{
          className:
            "translate-y-[10px] transition-[translate,scale,rotate] duration-200 starting:-translate-y-full starting:scale-90 starting:[rotate:x_80deg]",
        }}
      />
    </ak.PopoverProvider>
  );
}

function PannedMap() {
  const [x, setX] = useState(400);
  const store = ak.usePopoverStore({ placement: "bottom" });
  return (
    <>
      <ak.PopoverDisclosure store={store} className="absolute top-20 left-2">
        Show place
      </ak.PopoverDisclosure>
      <button
        className="absolute top-28 left-2"
        onClick={() => {
          flushSync(() => setX(x + 50));
          // No element moves, so the app reports the new point in the same way
          // as a page scroll.
          window.dispatchEvent(new Event("scroll"));
        }}
      >
        Pan
      </button>
      <DetailsPopover
        store={store}
        getAnchorRect={() => ({ x, y: 200, width: 20, height: 20 })}
      />
    </>
  );
}

function ArrowSize() {
  const [size, setSize] = useState(20);
  return (
    <ak.PopoverProvider placement="bottom">
      <button
        className="absolute top-20 left-2"
        onClick={() => setSize(size * 2)}
      >
        Larger arrow
      </button>
      <ak.PopoverDisclosure
        {...getAnchorProps({ position: "absolute", left: 400, top: 200 })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <DetailsPopover>
        <ak.PopoverArrow size={size} />
        Details
      </DetailsPopover>
    </ak.PopoverProvider>
  );
}

function RoundCorners() {
  return (
    <ak.PopoverProvider placement="bottom-start">
      {/* The size of the window doesn't change the space in this element. */}
      <div
        className="absolute overflow-hidden"
        style={{ left: 400, top: 200, width: 400, height: 300 }}
      >
        <ak.PopoverDisclosure
          {...getAnchorProps({
            position: "absolute",
            left: 100,
            top: 0,
            width: 24,
            padding: 0,
          })}
          aria-label="Anchor"
        >
          ?
        </ak.PopoverDisclosure>
        <ak.Popover
          aria-label="Details"
          gutter={8}
          autoFocusOnShow={false}
          hideOnInteractOutside={false}
          {...popover.jsx({
            className: "transition-none max-[1200px]:rounded-[40px]!",
            style: { ...popoverSize, borderWidth: 0, borderRadius: 0 },
          })}
        >
          <ak.PopoverArrow size={20} />
          Details
        </ak.Popover>
      </div>
    </ak.PopoverProvider>
  );
}

// The popover is as wide as the room that it has, and it moves so that its
// arrow points to the small button.
function HelpInNarrowPanel() {
  return (
    <ak.PopoverProvider placement="bottom-start">
      <div
        className="absolute overflow-hidden"
        style={{ left: 400, top: 200, width: 320, height: 300 }}
      >
        <ak.PopoverDisclosure
          {...getAnchorProps({
            position: "absolute",
            left: 100,
            top: 0,
            width: 24,
            padding: 0,
          })}
          aria-label="Anchor"
        >
          ?
        </ak.PopoverDisclosure>
        <DetailsPopover
          flip={false}
          slide={false}
          arrowPadding={20}
          style={{
            width: 300,
            maxWidth: "var(--popover-available-width)",
            borderWidth: 0,
          }}
        >
          <ak.PopoverArrow className="arrow" size={20} />
          Details
        </DetailsPopover>
      </div>
    </ak.PopoverProvider>
  );
}

function ZoomedCanvas() {
  const [zoom, setZoom] = useState(1);
  return (
    <ak.PopoverProvider placement="bottom">
      <button
        className="absolute top-20 left-2"
        onClick={() => setZoom(zoom / 2)}
      >
        Zoom out
      </button>
      <div
        role="region"
        aria-label="Canvas"
        className="absolute origin-top-left overflow-hidden"
        style={{
          left: 400,
          top: 200,
          width: 600,
          height: 400,
          transform: `scale(${zoom})`,
        }}
      >
        <ak.PopoverDisclosure {...getAnchorProps()}>
          Anchor
        </ak.PopoverDisclosure>
        <DetailsPopover
          unmountOnHide
          overflowPadding={20}
          // The delay keeps the size of this element at 0 for some frames.
          wrapperProps={{
            className:
              "transition-[scale] delay-100 duration-100 starting:scale-0",
          }}
        />
      </div>
    </ak.PopoverProvider>
  );
}

/** Renders its items in steps and tells the page about each new size. */
function GrowingList() {
  const [count, setCount] = useState(1);

  useEffect(() => {
    if (count === 4) return;
    // Lists that measure their items work in this way.
    // oxlint-disable-next-line react/set-state-in-effect
    setCount(count + 1);
  }, [count]);

  useLayoutEffect(() => {
    window.dispatchEvent(new Event("resize"));
  });

  return (
    <ul>
      {Array.from({ length: count }, (_, index) => (
        <li key={index} style={{ height: 30 }}>
          Item {index + 1}
        </li>
      ))}
    </ul>
  );
}

function ResizeReport() {
  return (
    <ak.PopoverProvider placement="bottom-start">
      <ak.PopoverDisclosure
        {...getAnchorProps({ position: "absolute", left: 400, top: 200 })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <DetailsPopover unmountOnHide style={{ height: "auto" }}>
        <GrowingList />
      </DetailsPopover>
    </ak.PopoverProvider>
  );
}

function PressedButton() {
  return (
    <ak.PopoverProvider placement="right-start">
      <ak.PopoverDisclosure
        {...button.jsx({
          $border: true,
          // The button shrinks to 98% by 94% while the user presses it.
          $activeDepth: 10,
          className: "absolute",
          style: { ...anchorSize, left: 400, top: 200 },
        })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <DetailsPopover style={{ width: "var(--popover-anchor-width)" }} />
    </ak.PopoverProvider>
  );
}

/**
 * The center of the button is at half a pixel, so each rounding error shows.
 */
function PressedOddButton({ scale }: { scale?: string }) {
  return (
    <div
      className="absolute origin-top-left"
      style={{ left: 400, top: 200, width: 300, height: 200, scale }}
    >
      <ak.PopoverProvider placement="bottom">
        <ak.PopoverDisclosure
          {...button.jsx({
            $border: true,
            $activeDepth: 10,
            className: "absolute",
            style: { width: 121, height: 41, left: 0, top: 0 },
          })}
        >
          Anchor
        </ak.PopoverDisclosure>
        <DetailsPopover />
      </ak.PopoverProvider>
    </div>
  );
}

function PressedOddButtonInScaledBlock() {
  return <PressedOddButton scale="0.9" />;
}

const pressedCardProps = active.jsx({
  $active: true,
  $activeDepth: 10,
  className: "absolute",
  style: { left: 400, top: 200, width: 300, height: 80 },
});

/** The card shrinks while the user presses anything in it. */
function PressedCard() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverAnchor role="group" aria-label="Card" {...pressedCardProps}>
        <ak.PopoverDisclosure {...getAnchorProps()}>
          Anchor
        </ak.PopoverDisclosure>
        <DetailsPopover sameWidth style={{ width: "auto" }} />
      </ak.PopoverAnchor>
    </ak.PopoverProvider>
  );
}

/**
 * A card that is a web component and renders the popover in its shadow tree.
 */
function PressedWebComponent() {
  const [shadowRoot, setShadowRoot] = useState<ShadowRoot | null>(null);
  const attach = (element: HTMLElement | null) => {
    if (!element) return;
    const root = element.shadowRoot ?? element.attachShadow({ mode: "open" });
    setShadowRoot(root);
  };
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverAnchor
        ref={attach}
        role="group"
        aria-label="Card"
        {...pressedCardProps}
      >
        <ak.PopoverDisclosure {...getAnchorProps()}>
          Anchor
        </ak.PopoverDisclosure>
      </ak.PopoverAnchor>
      {shadowRoot
        ? createPortal(
            <>
              <slot />
              <DetailsPopover sameWidth style={{ width: "auto" }} />
            </>,
            shadowRoot,
          )
        : null}
    </ak.PopoverProvider>
  );
}

function ShrunkAnchorInPanel() {
  return (
    <ak.PopoverProvider placement="right">
      <div
        role="region"
        aria-label="Panel"
        tabIndex={0}
        className="absolute overflow-y-auto"
        style={{ left: 400, top: 200, width: 300, height: 200 }}
      >
        <div style={{ height: 900 }}>
          <ak.PopoverDisclosure {...getAnchorProps({ scale: "0.5" })}>
            Anchor
          </ak.PopoverDisclosure>
        </div>
      </div>
      <DetailsPopover portal hideWhenAnchorHidden />
    </ak.PopoverProvider>
  );
}

const fruits = [
  "Apple",
  "Banana",
  "Cherry",
  "Grape",
  "Lemon",
  "Mango",
  "Orange",
  "Peach",
];

// With all fruits, the popover is 280px high and fits only above this anchor.
const fruitAnchorStyle = { position: "absolute", left: 400, top: 500 } as const;

function getFruitPopoverProps() {
  return popover.jsx({
    $border: false,
    $p: 0,
    className:
      "flex max-h-(--popover-available-height) flex-col transition-none",
    style: { width: 200 },
  });
}

function FilteredList() {
  const [search, setSearch] = useState("");
  const matches = fruits.filter((fruit) =>
    fruit.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <ak.ComboboxProvider
      placement="bottom"
      inputValue={search}
      setInputValue={setSearch}
      defaultSelectedValue="Apple"
    >
      <ak.ComboboxSelect
        aria-label="Fruit"
        {...comboboxSelect.jsx({
          $active: false,
          style: { ...anchorSize, ...fruitAnchorStyle },
        })}
      />
      <ak.ComboboxPopover
        aria-label="Fruits"
        gutter={8}
        {...getFruitPopoverProps()}
      >
        <ak.Combobox
          autoSelect
          aria-label="Search fruits"
          {...comboboxInput.jsx({
            style: { boxSizing: "border-box", height: 40 },
          })}
        />
        <ak.ComboboxList className="overflow-y-auto">
          {matches.map((fruit) => (
            <ak.ComboboxItem
              key={fruit}
              value={fruit}
              {...comboboxItem.jsx({ style: { height: 30 } })}
            />
          ))}
        </ak.ComboboxList>
      </ak.ComboboxPopover>
    </ak.ComboboxProvider>
  );
}

function LoadedList() {
  const [loaded, setLoaded] = useState(false);
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure {...getAnchorProps(fruitAnchorStyle)}>
        Fruits
      </ak.PopoverDisclosure>
      <ak.Popover aria-label="Fruits" gutter={8} {...getFruitPopoverProps()}>
        <ak.Button
          {...button.jsx({
            $active: false,
            className: "shrink-0",
            style: { height: 40 },
          })}
          onClick={() => setLoaded(!loaded)}
        >
          {loaded ? "Clear" : "Load"} fruits
        </ak.Button>
        <ul className="overflow-y-auto">
          {loaded
            ? fruits.map((fruit) => (
                <li key={fruit} style={{ height: 30 }}>
                  {fruit}
                </li>
              ))
            : null}
        </ul>
      </ak.Popover>
    </ak.PopoverProvider>
  );
}

interface FruitListPopoverProps {
  rowHeight: number;
  className: string;
  flip?: string;
}

function FruitListPopover({
  rowHeight,
  className,
  flip,
}: FruitListPopoverProps) {
  return (
    <ak.Popover
      aria-label="Fruits"
      gutter={8}
      flip={flip}
      {...popover.jsx({
        $border: false,
        $p: 0,
        className: `${className} overflow-y-auto transition-none`,
        style: { width: 200 },
      })}
    >
      <ul>
        {fruits.map((fruit) => (
          <li key={fruit} style={{ height: rowHeight }}>
            {fruit}
          </li>
        ))}
      </ul>
    </ak.Popover>
  );
}

/** A list with its own maximum height, which also fits below the anchor. */
function ShortList() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure {...getAnchorProps(fruitAnchorStyle)}>
        Fruits
      </ak.PopoverDisclosure>
      <FruitListPopover
        rowHeight={30}
        // Without a fallback for the variable, the popover has no maximum
        // height before its first position.
        className="max-h-[min(var(--popover-available-height),120px)]"
      />
    </ak.PopoverProvider>
  );
}

/** A list that is 720px high and keeps some extra space at the edge. */
function LongList() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure {...getAnchorProps(fruitAnchorStyle)}>
        Fruits
      </ak.PopoverDisclosure>
      <FruitListPopover
        rowHeight={90}
        className="max-h-[calc(var(--popover-available-height)-16px)]"
      />
    </ak.PopoverProvider>
  );
}

/** A list in a panel that ends below the window, on a page that scrolls. */
function LongListInPanel() {
  return (
    <div style={{ height: 1200 }}>
      <div
        className="absolute overflow-y-auto"
        style={{ left: 200, top: 200, width: 300, height: 900 }}
      >
        {/* On the right, the anchor leaves almost no space. */}
        <ak.PopoverProvider placement="right-start">
          <ak.PopoverDisclosure
            {...getAnchorProps({ position: "absolute", left: 160, top: 300 })}
          >
            Fruits
          </ak.PopoverDisclosure>
          <FruitListPopover
            flip="bottom-start"
            rowHeight={90}
            className="max-h-[min(var(--popover-available-height),300px)]"
          />
        </ak.PopoverProvider>
      </div>
    </div>
  );
}

interface FruitCardsProps {
  sameWidth?: boolean;
}

/** With less width, the cards take more rows, so the popover gets higher. */
function FruitCards({ sameWidth }: FruitCardsProps) {
  const [anchorStyle, setAnchorStyle] = useState<CSSProperties>({
    width: sameWidth ? 800 : 200,
  });
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure
        {...getAnchorProps({ ...fruitAnchorStyle, left: 200, ...anchorStyle })}
      >
        Fruits
      </ak.PopoverDisclosure>
      <ak.Popover
        aria-label="Fruits"
        gutter={8}
        shift={sameWidth ? "content" : 0}
        sameWidth={sameWidth}
        hideOnInteractOutside={false}
        {...popover.jsx({
          $border: false,
          $p: 0,
          className:
            "max-h-(--popover-available-height) max-w-(--popover-available-width) overflow-y-auto transition-none",
        })}
      >
        <ul className="flex flex-wrap">
          {fruits.map((fruit) => (
            <li key={fruit} style={{ width: 100, height: 70 }}>
              {fruit}
            </li>
          ))}
        </ul>
      </ak.Popover>
      {sameWidth ? (
        <div className="absolute top-2 right-2 flex gap-2">
          <ak.Button
            {...button.jsx()}
            onClick={() => setAnchorStyle({ width: 200 })}
          >
            Compact button
          </ak.Button>
          <ak.Button
            {...button.jsx()}
            onClick={() => setAnchorStyle({ width: 800, border: "1px solid" })}
          >
            Outlined button
          </ak.Button>
        </div>
      ) : null}
    </ak.PopoverProvider>
  );
}

function FruitCardsWithSameWidth() {
  return <FruitCards sameWidth />;
}

const scenarios = {
  Carousel,
  Banner,
  "Web component": WebComponent,
  "Right-to-left board": RightToLeftBoard,
  "Animated section": AnimatedSection,
  "Scroll-aware toolbar": ScrollAwareToolbar,
  "Scroll-aware panel": ScrollAwarePanel,
  "Growing panel": GrowingPanel,
  "Search form": SearchForm,
  Bookmarks,
  "Pointer bridge": PointerBridge,
  "Entry animation": EntryAnimation,
  "Panned map": PannedMap,
  "Arrow size": ArrowSize,
  "Round corners": RoundCorners,
  "Help in a narrow panel": HelpInNarrowPanel,
  "Zoomed canvas": ZoomedCanvas,
  "Resize report": ResizeReport,
  "Pressed button": PressedButton,
  "Pressed odd button": PressedOddButton,
  "Pressed odd button in a scaled block": PressedOddButtonInScaledBlock,
  "Pressed card": PressedCard,
  "Pressed web component": PressedWebComponent,
  "Shrunk anchor in a panel": ShrunkAnchorInPanel,
  "Filtered list": FilteredList,
  "Loaded list": LoadedList,
  "Short list": ShortList,
  "Long list": LongList,
  "Long list in a panel": LongListInPanel,
  "Fruit cards": FruitCards,
  "Fruit cards with the same width": FruitCardsWithSameWidth,
};

type ScenarioName = keyof typeof scenarios;

function isScenarioName(name: string): name is ScenarioName {
  return Object.hasOwn(scenarios, name);
}

export default function Example() {
  const [name, setName] = useState<ScenarioName>("Carousel");
  const Scenario = scenarios[name];
  return (
    <>
      <label className="absolute top-2 left-2">
        Scenario{" "}
        <select
          value={name}
          onChange={(event) => {
            const { value } = event.target;
            if (!isScenarioName(value)) return;
            setName(value);
          }}
        >
          {Object.keys(scenarios).map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <Scenario />
    </>
  );
}
