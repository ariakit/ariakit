import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { popover } from "@ariakit/ui/styles/popover";
import { Dynamic } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import {
  createSignal,
  createEffect,
  createRenderEffect,
  onSettled,
  flush,
  omit,
} from "solid-js";
import { styles } from "../styles.solid.ts";

// The tests compute each position from the pixels in this file, so no size or
// offset here depends on a font or on the root font size.
const anchorSize = { width: "120px", height: "80px" };
const popoverSize = { width: "200px", height: "100px" };

function getAnchorProps(style?: JSX.CSSProperties) {
  return styles(button, {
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
function DetailsPopover(
  props: Omit<ak.PopoverProps, "style"> & { style?: JSX.CSSProperties },
) {
  return (
    <ak.Popover
      aria-label="Details"
      gutter={8}
      autoFocusOnShow={false}
      hideOnInteractOutside={false}
      {...omit(props, "style", "children")}
      {...styles(popover, {
        class: "transition-none",
        style: { ...popoverSize, ...props.style },
      })}
    >
      {props.children ?? "Details"}
    </ak.Popover>
  );
}

function Carousel() {
  const [index, setIndex] = createSignal(0);

  return (
    <ak.PopoverProvider placement="bottom">
      <button
        class="absolute top-20 left-2"
        onClick={() => setIndex(index() ? 0 : 1)}
      >
        {index() ? "Previous slide" : "Next slide"}
      </button>
      <div
        role="region"
        aria-label="Photos"
        class="absolute overflow-hidden"
        style={{ left: "400px", top: "300px", width: "300px", height: "80px" }}
      >
        <div
          class="flex"
          style={{ transform: `translateX(${index() * -300}px)` }}
        >
          <div class="flex-none" style={{ width: "300px" }}>
            <ak.PopoverDisclosure {...getAnchorProps()}>
              Photo 1
            </ak.PopoverDisclosure>
          </div>
          <div class="flex-none" style={{ width: "300px" }}>
            Photo 2
          </div>
        </div>
      </div>
      <DetailsPopover portal />
    </ak.PopoverProvider>
  );
}

function Banner() {
  const [visible, setVisible] = createSignal(false);

  return (
    <ak.PopoverProvider placement="bottom">
      <button class="absolute top-20 left-2" onClick={() => setVisible(true)}>
        Show banner
      </button>
      <div class="absolute" style={{ left: "400px", top: "200px" }}>
        {visible() ? <div style={{ height: "40px" }}>New version</div> : null}
        <ak.PopoverDisclosure {...getAnchorProps()}>
          Anchor
        </ak.PopoverDisclosure>
      </div>
      <DetailsPopover />
    </ak.PopoverProvider>
  );
}

/** A web component that scrolls its children in its shadow tree. */
function ScrollPanel(props: { children: JSX.Element }) {
  const attach = (element: HTMLElement | null) => {
    if (!element) return;
    if (element.shadowRoot) return;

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
      class="absolute"
      style={{ left: "400px", top: "200px", width: "300px" }}
    >
      {props.children}
    </div>
  );
}

function WebComponent() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ScrollPanel>
        <div style={{ height: "900px", "padding-top": "200px" }}>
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
        class="absolute top-0 right-0"
        style={{ width: "2400px", height: "1px" }}
      />
      <ak.PopoverProvider placement="bottom">
        <div
          role="region"
          aria-label="Last column"
          tabindex={0}
          class="absolute overflow-y-auto"
          style={{
            right: "2000px",
            top: "200px",
            width: "300px",
            height: "200px",
          }}
        >
          <div style={{ height: "900px" }}>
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
  const [expanded, setExpanded] = createSignal(true);

  return (
    <ak.PopoverProvider placement="right">
      <button
        class="absolute top-20 left-2"
        aria-expanded={expanded() ? "true" : "false"}
        onClick={() => setExpanded(!expanded())}
      >
        Section
      </button>
      <div
        class="absolute overflow-hidden transition-[height] duration-200"
        style={{
          left: "400px",
          top: "200px",
          height: expanded() ? "100px" : "0px",
        }}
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
  const [compact, setCompact] = createSignal(false);

  onSettled(() => {
    const onScroll = () => {
      // Without this, Solid would move the toolbar after the event.
      flush(() => setCompact(window.scrollY > 0));
    };

    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  });

  return (
    <>
      <div class="absolute top-0 left-0" style={{ height: "2400px" }}>
        Article
      </div>
      <ak.PopoverProvider placement="bottom">
        <div
          role="toolbar"
          aria-label="Article"
          class="fixed"
          style={{ left: "400px", top: compact() ? "100px" : "200px" }}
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
  const [compact, setCompact] = createSignal(false);

  onSettled(() => {
    const onScroll = () => {
      // Without this, Solid would change the panel after the event.
      flush(() => setCompact(window.scrollY > 0));
    };

    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  });

  return (
    <>
      <div class="absolute top-0 left-0" style={{ height: "2400px" }}>
        Article
      </div>
      <ak.PopoverProvider placement="bottom">
        <div
          role="region"
          aria-label="Summary"
          class="fixed"
          style={{
            left: "400px",
            top: "200px",
            width: "300px",
            height: "250px",
            "padding-left": "90px",
            "padding-top": "120px",
            overflow: compact() ? "hidden" : undefined,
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
  const [open, setOpen] = createSignal(false);
  const [large, setLarge] = createSignal(false);
  let ref: HTMLDivElement | undefined;

  // The panel makes room for the popover one frame after the popover gets its
  // first size report, and before it gets the next one. This observer starts
  // before the one of the popover, so it also reports first.
  createRenderEffect(open, (isOpen) => {
    if (!isOpen) return;
    if (!ref) return;

    let frame = 0;
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      frame = requestAnimationFrame(() => {
        // Without this, Solid could render the panel after that frame.
        flush(() => setLarge(true));
      });
    });
    observer.observe(ref);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });

  return (
    <div
      ref={(node) => {
        ref = node;
      }}
      class="absolute overflow-hidden"
      style={{
        left: "360px",
        top: "200px",
        width: "400px",
        height: large() ? "400px" : "250px",
        "padding-left": "40px",
      }}
    >
      <ak.PopoverProvider
        placement="bottom-start"
        open={open()}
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
            "max-height": "var(--popover-available-height)",
            overflow: "hidden",
          }}
        >
          <div style={{ height: "600px" }}>Details</div>
        </DetailsPopover>
      </ak.PopoverProvider>
    </div>
  );
}

function SearchForm() {
  return (
    // The browser puts each control on the form element by its name, in place of
    // the `matches` method.
    <form class="absolute" style={{ left: "400px", top: "200px" }}>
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
  const store = ak.createPopoverStore({ placement: "bottom-start" });
  const [removed, setRemoved] = createSignal(false);

  return (
    <>
      {removed() ? null : (
        <a
          href="https://ariakit.com"
          tabindex={0}
          {...getAnchorProps({
            position: "absolute",
            left: "400px",
            top: "200px",
          })}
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
        {removed() ? (
          <div role="status" style={{ height: "200px" }}>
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
  const store = ak.createPopoverStore({ placement: "bottom" });
  const placement = ak.useStoreState(store, "currentPlacement");

  return (
    <>
      <ak.PopoverDisclosure
        store={store}
        {...getAnchorProps({
          position: "absolute",
          left: "400px",
          top: "510px",
        })}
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
          class: "transition-transform duration-50",
          style: {
            "padding-top": placement() === "bottom" ? "40px" : undefined,
          },
        }}
      />
    </>
  );
}

function EntryAnimation() {
  return (
    <ak.PopoverProvider placement="bottom">
      <ak.PopoverDisclosure
        {...getAnchorProps({
          position: "absolute",
          left: "400px",
          top: "200px",
        })}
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
          class:
            "translate-y-[10px] transition-[translate,scale,rotate] duration-200 starting:-translate-y-full starting:scale-90 starting:[rotate:x_80deg]",
        }}
      />
    </ak.PopoverProvider>
  );
}

function PannedMap() {
  const [x, setX] = createSignal(400);
  const store = ak.createPopoverStore({ placement: "bottom" });

  return (
    <>
      <ak.PopoverDisclosure store={store} class="absolute top-20 left-2">
        Show place
      </ak.PopoverDisclosure>
      <button
        class="absolute top-28 left-2"
        onClick={() => {
          flush(() => setX(x() + 50));
          // No element moves, so the app reports the new point in the same way
          // as a page scroll.
          window.dispatchEvent(new Event("scroll"));
        }}
      >
        Pan
      </button>
      <DetailsPopover
        store={store}
        getAnchorRect={() => ({ x: x(), y: 200, width: 20, height: 20 })}
      />
    </>
  );
}

function ArrowSize() {
  const [size, setSize] = createSignal(20);

  return (
    <ak.PopoverProvider placement="bottom">
      <button
        class="absolute top-20 left-2"
        onClick={() => setSize(size() * 2)}
      >
        Larger arrow
      </button>
      <ak.PopoverDisclosure
        {...getAnchorProps({
          position: "absolute",
          left: "400px",
          top: "200px",
        })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <DetailsPopover>
        <ak.PopoverArrow size={size()} />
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
        class="absolute overflow-hidden"
        style={{ left: "400px", top: "200px", width: "400px", height: "300px" }}
      >
        <ak.PopoverDisclosure
          {...getAnchorProps({
            position: "absolute",
            left: "100px",
            top: "0px",
            width: "24px",
            padding: "0px",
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
          {...styles(popover, {
            class: "transition-none max-[1200px]:rounded-[40px]!",
            style: {
              ...popoverSize,
              "border-width": "0px",
              borderRadius: "0px",
            },
          })}
        >
          <ak.PopoverArrow size={20} />
          Details
        </ak.Popover>
      </div>
    </ak.PopoverProvider>
  );
}

function ZoomedCanvas() {
  const [zoom, setZoom] = createSignal(1);

  return (
    <ak.PopoverProvider placement="bottom">
      <button
        class="absolute top-20 left-2"
        onClick={() => setZoom(zoom() / 2)}
      >
        Zoom out
      </button>
      <div
        role="region"
        aria-label="Canvas"
        class="absolute origin-top-left overflow-hidden"
        style={{
          left: "400px",
          top: "200px",
          width: "600px",
          height: "400px",
          transform: `scale(${zoom()})`,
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
            class: "transition-[scale] delay-100 duration-100 starting:scale-0",
          }}
        />
      </div>
    </ak.PopoverProvider>
  );
}

/** Renders its items in steps and tells the page about each new size. */
function GrowingList() {
  const [count, setCount] = createSignal(1);

  createRenderEffect(count, () => {
    window.dispatchEvent(new Event("resize"));
  });

  createEffect(count, (length) => {
    if (length < 4) {
      setCount(length + 1);
    }
  });

  return (
    <ul>
      {Array.from({ length: count() }, (_, index) => (
        <li style={{ height: "30px" }}>Item {index + 1}</li>
      ))}
    </ul>
  );
}

function ResizeReport() {
  return (
    <ak.PopoverProvider placement="bottom-start">
      <ak.PopoverDisclosure
        {...getAnchorProps({
          position: "absolute",
          left: "400px",
          top: "200px",
        })}
      >
        Anchor
      </ak.PopoverDisclosure>
      <DetailsPopover unmountOnHide style={{ height: "auto" }}>
        <GrowingList />
      </DetailsPopover>
    </ak.PopoverProvider>
  );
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
  "Zoomed canvas": ZoomedCanvas,
  "Resize report": ResizeReport,
};

type ScenarioName = keyof typeof scenarios;

function isScenarioName(name: string): name is ScenarioName {
  return Object.hasOwn(scenarios, name);
}

export default function Example() {
  const [name, setName] = createSignal<ScenarioName>("Carousel");

  return (
    <>
      <label class="absolute top-2 left-2">
        Scenario{" "}
        <select
          value={name()}
          onChange={(event) => {
            const { value } = event.currentTarget;
            if (!isScenarioName(value)) return;
            setName(value);
          }}
        >
          {Object.keys(scenarios).map((item) => (
            <option>{item}</option>
          ))}
        </select>
      </label>
      <Dynamic component={scenarios[name()]} />
    </>
  );
}
