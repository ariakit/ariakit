/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  DisclosureContent,
  useDisclosureStore,
  useStoreState,
} from "@ariakit/react";
import { BoundingBox } from "@ariakit/ui/components/bounding-box.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Input,
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { TextFrame } from "@ariakit/ui/components/text-frame.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { cx } from "clava";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CodeIcon,
  ExternalLinkIcon,
  GlobeIcon,
  RotateCwIcon,
} from "lucide-react";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
} from "react";
import { useEffect, useId, useRef, useState } from "react";
import {
  CopyPromptButton,
  copyPromptMessages,
  useCopyPrompt,
} from "#app/components/copy-prompt-button.react.tsx";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import type { PreviewCardPanelProps } from "#app/components/preview-card-panel.react.tsx";
import {
  PreviewLoader,
  usePreviewLoading,
} from "#app/components/preview-loader.react.tsx";
import { subscribeAppTheme } from "#app/lib/app-theme.ts";
import { getExamplePrompt } from "#app/lib/example-prompt.ts";
import type { PreviewCode } from "#app/lib/preview-code.ts";
import type {
  PreviewCommandMessage,
  PreviewScrollMessage,
} from "#app/lib/preview-embed.ts";
import {
  isPreviewFrameMessage,
  PREVIEW_MESSAGE_TYPE,
} from "#app/lib/preview-embed.ts";
import {
  PREVIEW_FRAME_MARGIN,
  postFrameTheme,
  postToFrame,
} from "#app/lib/preview-frames.ts";
import { reloadPreview } from "#app/lib/preview-hydration.ts";
import { Pattern } from "#app/plus/ui/components/pattern.ariakit.react.tsx";

// Chrome scrolls about 40 pixels for each line of a line-based wheel event.
const WHEEL_LINE_HEIGHT = 40;

// The narrowest preview viewport fits small phones.
const MIN_VIEWPORT_WIDTH = 320;

// Arrow keys resize the viewport by this many pixels, or ten times as many with
// Shift.
const RESIZE_STEP = 16;

// The panel brings TanStack Query and the code block, which a page with cards
// needs only when someone wants an example, so its module loads then.
function loadPreviewCardPanel() {
  return import("#app/components/preview-card-panel.react.tsx");
}

type PreviewCardPanelModule = Awaited<ReturnType<typeof loadPreviewCardPanel>>;

export interface PreviewCardProps {
  /**
   * The id of the section around the card, which the title links to.
   */
  sectionId: string;
  /**
   * The id of the heading of the card. The title in it labels the section
   * around the card. See `getPreviewCardTitleId`.
   */
  headingId: string;
  /**
   * The level of the heading, such as 3 for an example under the examples
   * heading of a page.
   * @default 2
   */
  headingLevel?: 2 | 3;
  /**
   * The id of the preview, such as `skeleton/timing`.
   */
  previewId: string;
  title: string;
  /**
   * Whether the code of the example needs Ariakit Plus, which a badge after the
   * title says.
   */
  plus?: boolean;
  /**
   * The URL of the preview page.
   */
  href: string;
  /**
   * Renders `children` in the card instead of the preview page in an iframe.
   */
  inline?: boolean;
  /**
   * Gives the iframe the height of a full page.
   */
  fullscreen?: boolean;
  /**
   * The minimum height of the preview, as a CSS length. A preview can grow past
   * it. Takes precedence over the `fullscreen` height, but a `fullscreen`
   * preview keeps this height instead of growing.
   */
  minHeight?: string;
  /**
   * Renders browser chrome with navigation buttons and the address of the
   * preview page above the iframe.
   */
  browser?: boolean;
  /**
   * Renders the card as a tile of a gallery grid. The tile is the window: the
   * top bar shows the number of the tile before the title, and a darker canvas
   * with dots fills the room that a narrower preview leaves.
   */
  tile?: boolean;
  /**
   * The number of the tile in the gallery, such as `01`.
   */
  number?: string;
  /**
   * Whether the handle can resize the preview. A tile that shares its row in a
   * gallery grid keeps its width.
   * @default true
   */
  resizable?: boolean;
  /**
   * Whether the tile has a bounding box: a square on each of its four outer
   * corners, on the lines of the grid. It doesn't move or resize with the
   * preview.
   */
  boundingBox?: boolean;
  /**
   * The inline preview.
   */
  children?: ReactNode;
  /** The code of the entry file, which the panel of the card loads. */
  code: PreviewCode;
  /**
   * The name of the example in the CLI, such as `dialog/side-sheet`, for the
   * prompt and the command in the panel. A preview that never gets into the CLI
   * has none, and its panel shows only the code.
   */
  cliName?: string;
  /** The highlighted command that adds the example, if the CLI can. */
  commandHtml?: string;
}

/**
 * Returns the id of the title in the heading of a card, which labels the
 * section around the card. The heading also has the number of a tile, which
 * stays out of the name.
 */
export function getPreviewCardTitleId(headingId: string) {
  return `${headingId}-text`;
}

/**
 * A card that renders a preview in a window-like chrome. The top bar shows the
 * title, or browser controls for previews that navigate between routes, and
 * buttons to copy the prompt of the example, to show its code, to reload the
 * preview, and to open the preview page in a new tab. The first two open a
 * panel over the preview, which stays mounted under it.
 */
export function PreviewCard({
  sectionId,
  headingId,
  headingLevel = 2,
  previewId,
  title,
  plus,
  href,
  inline,
  fullscreen,
  minHeight,
  browser,
  tile,
  number,
  resizable = true,
  boundingBox,
  children,
  code,
  cliName,
  commandHtml,
}: PreviewCardProps) {
  // Whether the preview scrolls with the wheel and touches instead of the page.
  const [active, setActive] = useState(false);
  // An app shell fills its frame, so a fullscreen frame keeps its height.
  const fitContent = !fullscreen;
  const frame = usePreviewFrame(href, setActive, fitContent);
  const panel = usePreviewCardPanel({ title, code, cliName });
  // An inline example renders again from its initial state, and a frame loads
  // its current page again.
  const reload = () => {
    if (inline) {
      reloadPreview(previewId);
      return;
    }
    frame.send("reload");
  };
  return (
    // A card that grows to its grid row gives the extra height to the window.
    // The em-based corners of the card stay the same at any page text size
    // with a fixed size. Firefox resolves the radius and padding of an element
    // against its parent font size, so a wrapper sets it. The wrapper is also a
    // spacing context, so an inline example gets the same spacing as in its
    // own page, whatever the text size of the page around the card.
    <div
      // The tile passes values to its bounding box through the wrapper. See
      // gallery.css.
      data-preview-tile-root={tile || undefined}
      className="ui-spacing-em grid grid-cols-1 text-base"
      style={
        minHeight
          ? ({
              // A tile keeps at least its own minimum height below its bar. See
              // gallery.css.
              "--preview-card-min-height": tile
                ? `max(var(--tile-stage-min-height), ${minHeight})`
                : minHeight,
            } as CSSProperties)
          : undefined
      }
    >
      <Frame
        // An interaction anywhere in the window, such as a click on its top
        // bar, lets the preview scroll. A click on the window moves focus to
        // it, so focus stays in the window.
        data-preview-card
        data-preview-tile={tile || undefined}
        // An active tile paints above the tiles around it, whose bounding boxes
        // share its corners, so its selected bounding box stays whole. See
        // gallery.css.
        data-preview-active={(tile && active) || undefined}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (!panel.wanted) return;
          if (event.key !== "Escape") return;
          if (event.defaultPrevented) return;
          event.preventDefault();
          panel.close();
        }}
        // A tile is the window, on the surface of the gallery, between the
        // lines of the grid.
        $border={!tile}
        // The viewport corners take this radius, so they match the macOS
        // browser window (20px at the default radius). The card adds its
        // padding and border to it, and stays sharp when the theme radius is
        // zero.
        $rounded={tile ? "none" : "calc(var(--radius) * 5)"}
        $innerRounded={!tile}
        $forceRounded={!tile}
        $lighten={tile ? undefined : 0.3}
        $orientation="vertical"
        $p={tile ? 0 : 1}
        className={cx(
          "relative grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)]",
          // TODO: Remove h-full once WebKit keeps a stretched grid item's
          // height when toggling an absolute child's display.
          tile && "h-full",
          // The preview of a card outside a gallery can be shorter than a
          // panel needs. A tile always has the room.
          panel.open && !tile && "min-h-[28rem]",
          getMaxHeight({ inline, popupRoom: frame.popupRoom }),
        )}
      >
        <Frame
          // TODO: Make the bar a size container again, and remove
          // preview-card-bars.ts, once Chrome Stable fixes the layout bugs that
          // its query hit.
          // https://issues.chromium.org/issues/578117951
          // https://github.com/ariakit/ariakit/issues/8283
          // A page script marks narrow browser chrome, for the label below. It
          // can mark the bar before the card hydrates. See
          // preview-card-bars.ts.
          data-preview-bar={browser || undefined}
          data-tile-bar={tile || undefined}
          suppressHydrationWarning={browser}
          $cover={!tile}
          // Slightly more than the card padding, to suit the rounder corners. A
          // tile bar has no rules, and its parts set their own space.
          $p={tile ? 0 : 1.5}
          className={cx(
            "flex items-center text-sm",
            // The tile sets the minimum height of its example from the
            // height of its bar.
            tile ? "h-(--tile-bar-height)" : "gap-2",
            browser && "group/bar",
            // A line separates the bar from the panel, from a page that fills
            // its tile, as in a window, and from a preview with a handle,
            // which would otherwise have no edge at its top. It's a shadow, so
            // the bar keeps its height.
            tile &&
              (fullscreen || resizable || panel.open) &&
              "shadow-[inset_0_-1px_0_var(--tile-edge)]",
          )}
        >
          <TextFrame
            id={headingId}
            render={headingLevel === 3 ? <h3 /> : <h2 />}
            $p={tile ? 0 : 2}
            $layer="transparent"
            className={cx(
              // Browser controls replace the visible title. A tile keeps
              // its number.
              !tile && (browser ? "sr-only" : "min-w-0 flex-1 truncate"),
              // The title starts as far from the start line as the last
              // icon of the toolbar ends from the end line.
              tile && "flex items-baseline gap-2.5 ps-[1rem] text-[0.8125rem]",
              tile && (browser ? "flex-none pe-2.5" : "min-w-0 flex-1 pe-3"),
              "font-medium",
            )}
          >
            {/* The number is decoration, so the title names the section. */}
            {number && (
              <span
                aria-hidden
                className="flex-none font-mono text-[0.6875rem] font-normal ak-ink-60"
              >
                {number}
              </span>
            )}
            {/* A hidden title has no link, which would take focus without
                showing it. */}
            {browser ? (
              <span
                id={getPreviewCardTitleId(headingId)}
                className={tile ? "sr-only" : undefined}
              >
                {title}
              </span>
            ) : (
              <a
                id={getPreviewCardTitleId(headingId)}
                href={`#${sectionId}`}
                // A long title truncates, so a tooltip shows the full text.
                title={title}
                className={cx(
                  "hover:underline hover:decoration-1 hover:underline-offset-[0.25em]",
                  tile && "truncate",
                )}
              >
                {title}
              </a>
            )}
            {/* Outside a tile, the title is no flex container. */}
            {plus && <PlusBadge className={tile ? "flex-none" : "ms-2"} />}
          </TextFrame>
          {browser && (
            <PreviewCardBrowserControls
              frame={frame}
              tile={tile}
              // The panel would cover the page that the buttons show.
              onNavigate={panel.close}
            />
          )}
          <ButtonGroup
            $rounded="xl"
            // A tile has square corners and no padding, which would square the
            // nested corners too, so the controls of its bar keep their own
            // corners.
            $forceRounded={tile}
            $p={0}
            $joined={false}
            $gap="xs"
            $layer="transparent"
            // The toolbar has the same space on its top, end, and bottom.
            className={tile ? "m-1.5 flex-none" : undefined}
          >
            {cliName && (
              <Tooltip
                text={
                  browser
                    ? panel.wanted
                      ? "Show preview"
                      : "Copy prompt"
                    : null
                }
              >
                <CopyPromptButton
                  ref={panel.promptButtonRef}
                  open={panel.wanted}
                  // The panel shows the result, unless it can't load.
                  feedback={panel.wanted ? undefined : panel.promptFeedback}
                  // The address needs the room in narrow browser chrome.
                  // Without scripts, nothing marks a narrow bar, and nothing
                  // can copy, so the label hides.
                  labelClassName={
                    browser
                      ? "group-data-narrow/bar:sr-only noscript:sr-only"
                      : undefined
                  }
                  onPointerEnter={panel.prepare}
                  onFocus={panel.prepare}
                  onClick={panel.wanted ? panel.close : panel.copyPrompt}
                  $ink={80}
                />
              </Tooltip>
            )}
            {cliName && (
              // Announces the result, which can show away from the focus. The
              // element is always there, because screen readers can miss the
              // text of a new one.
              <span role="status" className="sr-only">
                {!panel.travels &&
                  panel.promptFeedback &&
                  copyPromptMessages[panel.promptFeedback]}
              </span>
            )}
            <Tooltip text="Code">
              <Button
                ref={panel.codeButtonRef}
                aria-label="Code"
                aria-pressed={panel.wanted && panel.start === "code"}
                onPointerEnter={panel.prepare}
                onFocus={panel.prepare}
                onClick={panel.toggleCode}
                $ink={80}
                $selectedInvert
              >
                <ButtonSlot>
                  <CodeIcon />
                </ButtonSlot>
              </Button>
            </Tooltip>
            {/* Browser chrome has its own reload button. */}
            {!browser && (
              <Tooltip text="Reload preview">
                <Button
                  aria-label="Reload preview"
                  onClick={() => {
                    // The panel would cover the result.
                    panel.close();
                    reload();
                  }}
                  $ink={80}
                >
                  <ButtonSlot>
                    <RotateCwIcon />
                  </ButtonSlot>
                </Button>
              </Tooltip>
            )}
            <Tooltip text="Open preview in a new tab">
              <Button
                render={
                  <a href={frame.location} target="_blank" rel="noreferrer" />
                }
                aria-label="Open preview in a new tab"
                $ink={80}
              >
                <ButtonSlot>
                  <ExternalLinkIcon />
                </ButtonSlot>
              </Button>
            </Tooltip>
          </ButtonGroup>
        </Frame>
        {inline ? (
          <PreviewCardInline
            active={active}
            covered={panel.open}
            onActiveChange={setActive}
            tile={tile}
            resizable={resizable}
          >
            {children}
          </PreviewCardInline>
        ) : (
          <PreviewCardViewport
            active={active}
            covered={panel.open}
            frame={frame}
            title={title}
            href={href}
            fullscreen={fullscreen}
            minHeight={minHeight}
            tile={tile}
            resizable={resizable}
          />
        )}
        {panel.mounted && panel.module && (
          // The panel slides inside the place of the preview, which clips it.
          <Frame
            // A tile is the window, so its panel has no edge or corners, as its
            // viewport.
            $border={!tile}
            $borderType="ring"
            // The edge of the preview, which it covers.
            $edge={active && !tile ? "brand" : undefined}
            $edgeRaw={active && !tile}
            $rounded={tile ? "none" : undefined}
            $p="none"
            className="pointer-events-none absolute inset-0 isolate col-[1/2] row-[2/3] overflow-clip"
          >
            <DisclosureContent
              ref={panel.contentRef}
              store={panel.disclosure}
              data-panel-slide
              inert={!panel.open}
              render={<Frame $layer $p="none" $rounded="none" />}
              className={cx(
                "pointer-events-auto size-full ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                "transition-[translate] duration-220 not-data-enter:translate-y-full data-enter:duration-320",
              )}
            >
              <panel.module.PreviewCardPanel
                sectionId={sectionId}
                plus={plus}
                code={code}
                cliName={cliName}
                commandHtml={commandHtml}
                headingLevel={headingLevel === 3 ? 4 : 3}
                start={panel.start}
                onCopyPrompt={panel.copyPrompt}
                promptFeedback={panel.promptFeedback}
                promptSourceRef={panel.travels ? panel.promptButtonRef : null}
                onPromptArrive={panel.arrive}
              />
            </DisclosureContent>
          </Frame>
        )}
        {tile && boundingBox && (
          // The squares mark the corners of the whole tile, and the lines of
          // the grid are its outline. While the preview scrolls instead of the
          // page, the bounding box is selected: it draws its outline in brand on the
          // lines of the grid, with brand squares, in place of the ring below.
          // It always renders, as the ring does. See gallery.css.
          <BoundingBox
            data-tile-bounding-box
            data-selected={active || undefined}
            $corners
            $outline={false}
          />
        )}
        {tile && (
          // While the preview scrolls instead of the page, the brand edge
          // rings the whole tile, above the bar and the preview. It stays in
          // the tile, where the sidebars can't cover it. It always renders,
          // so the page doesn't restyle as elements come and go.
          <span
            aria-hidden
            data-preview-ring
            data-active={active || undefined}
            className="pointer-events-none absolute inset-0 z-2 not-data-active:hidden ring-1 ring-brand ring-inset"
          />
        )}
      </Frame>
    </div>
  );
}

interface UsePreviewCardPanelParams {
  title: string;
  code: PreviewCode;
  cliName?: string;
}

/**
 * Opens the panel of a card at its prompt or at its code. The panel shows once
 * its module loads, which starts on a sign of intent, such as a pointer over a
 * button that opens it.
 */
function usePreviewCardPanel({
  title,
  code,
  cliName,
}: UsePreviewCardPanelParams) {
  const promptButtonRef = useRef<HTMLButtonElement>(null);
  const codeButtonRef = useRef<HTMLButtonElement>(null);
  const [module, setModule] = useState<PreviewCardPanelModule>();
  const [wanted, setWanted] = useState(false);
  const [start, setStart] = useState<PreviewCardPanelProps["start"]>("prompt");
  const contentRef = useRef<HTMLDivElement>(null);
  const getPrompt = () =>
    getExamplePrompt({
      title,
      name: cliName ?? "",
      site: window.location.origin,
    });
  const open = wanted && !!module;
  const promptCopy = useCopyPrompt(getPrompt, wanted);
  const disclosure = useDisclosureStore({ open });
  const mounted = useStoreState(disclosure, "mounted");

  const prepare = async () => {
    // An open panel loads its own parts. Another request would replace a
    // failure that it shows.
    if (open) return module;
    try {
      const module = await loadPreviewCardPanel();
      // The panel shows other parts to a person without Ariakit Plus, and for
      // an example that the last release doesn't have.
      await module.preparePreviewCardPanel({ code, cliName });
      setModule(module);
      return module;
    } catch {
      // A failed request, such as offline, keeps the preview. The next press
      // tries again.
      setWanted(false);
      return null;
    }
  };

  const canCopyPrompt = async () => {
    const module = await prepare();
    // Without the panel, nothing tells whether the last release has the
    // example, so the bar still copies.
    return !module || module.hasPrompt(cliName ?? "");
  };

  const openAt = (start: PreviewCardPanelProps["start"]) => {
    setStart(start);
    setWanted(true);
    // The person can press a button without a sign of intent before it.
    void prepare();
  };

  const close = () => {
    promptCopy.reset();
    setWanted(false);
    // The panel takes no focus as it goes. The buttons in the bar keep theirs.
    const content = contentRef.current;
    if (!content?.contains(content.ownerDocument.activeElement)) return;
    const buttonRef = start === "prompt" ? promptButtonRef : codeButtonRef;
    buttonRef.current?.focus({ preventScroll: true });
  };

  const copyPrompt = () => {
    // The button in an open panel shows its own result.
    const travels = !open;
    // The panel says when the MCP server doesn't have the example yet, or what
    // Ariakit Plus gives.
    if (!module) {
      void promptCopy.copy({ travels, allowed: canCopyPrompt() });
    } else if (module.hasPrompt(cliName ?? "")) {
      void promptCopy.copy({ travels });
    }
    if (open) return;
    openAt("prompt");
  };

  const toggleCode = () => {
    if (wanted && start === "code") {
      close();
      return;
    }
    openAt("code");
  };

  return {
    promptButtonRef,
    codeButtonRef,
    module,
    wanted,
    open,
    start,
    mounted,
    disclosure,
    contentRef,
    travels: promptCopy.travels,
    arrive: promptCopy.arrive,
    promptFeedback: promptCopy.feedback,
    prepare,
    close,
    copyPrompt,
    toggleCode,
  };
}

interface GetMaxHeightParams {
  inline?: boolean;
  popupRoom: boolean;
}

/**
 * Returns the class that limits the window height. A preview grid sets the
 * limit, and the viewport row gives up the difference, so a tall example
 * scrolls inside its card.
 */
function getMaxHeight({ inline, popupRoom }: GetMaxHeightParams) {
  if (inline) return "max-h-(--preview-card-max-height,none)";
  // The limit would clip a popup that needs room below the example.
  if (popupRoom) return "";
  // Content whose height follows the frame, such as an element with the height
  // of the viewport, would grow the frame with each height that its page
  // reports. Outside a preview grid, a window stops at the screen height.
  return "max-h-(--preview-card-max-height,100svh)";
}

type PreviewFrame = ReturnType<typeof usePreviewFrame>;

/**
 * Follows the location and history of the preview page in the iframe, and sends
 * it the site theme, the viewport radius, and navigation commands. Reports
 * whether the page scrolls to `onActiveChange`. Unless `fitContent` is false,
 * the frame takes the height that the page reports.
 */
function usePreviewFrame(
  href: string,
  onActiveChange: (active: boolean) => void,
  fitContent: boolean,
) {
  const ref = useRef<HTMLIFrameElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [location, setLocation] = useState(href);
  const [loaded, setLoaded] = useState(false);
  const [opening, setOpening] = useState(false);
  // Whether the page reports room for a popup that didn't fit the frame.
  const [popupRoom, setPopupRoom] = useState(false);
  const [history, setHistory] = useState({
    canGoBack: false,
    canGoForward: false,
  });
  // An interaction with the card, such as a resize with the handle, lets the
  // page scroll, as a click in it does. The page cannot see clicks and focus on
  // the docs page, so the card tells it when the person moves on.
  const activatedRef = useRef(false);
  // Lets the returned function activate the frame as the card does.
  const activateRef = useRef<() => void>(undefined);

  useEffect(() => {
    const iframe = ref.current;
    if (!iframe) return;
    const postTheme = () => postFrameTheme(iframe);
    const isFocusInCard = () => {
      const card = iframe.closest("[data-preview-card]") ?? iframe;
      return card.contains(iframe.ownerDocument.activeElement);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow) return;
      if (!isPreviewFrameMessage(event.data)) return;
      if (event.data.action === "scroll") {
        scrollPage(iframe, event.data);
        return;
      }
      if (event.data.action === "size") {
        if (!fitContent) return;
        // The class height stays as the fallback for pages that don't report a
        // height. A popup that scrolls its content gets at least the fallback
        // height. React renders no style here. See the iframe below.
        const { height, scrollingPopup } = event.data;
        if (height == null) {
          iframe.style.removeProperty("height");
        } else if (scrollingPopup) {
          iframe.style.height = `max(${height}px, var(--preview-frame-height))`;
        } else {
          iframe.style.height = `${height}px`;
        }
        setPopupRoom(event.data.popupRoom);
        return;
      }
      // The card effect below follows the activity of the page.
      if (event.data.action === "escape") return;
      if (event.data.action === "active") return;
      if (event.data.action === "activate") return;
      // Each new document in the frame reports its location while it parses, so
      // it gets the theme before it renders.
      postTheme();
      const { href, canGoBack, canGoForward } = event.data;
      // The link to open the preview uses this value.
      if (isWebUrl(href)) {
        setLocation(href);
      }
      setHistory({ canGoBack, canGoForward });
      // A reload or a full page navigation in the frame reports a new document
      // that has not loaded yet.
      setLoaded(event.data.loaded);
      setOpening(event.data.opening ?? false);
      // A new document starts inactive, and it could not receive an activation
      // sent while it loaded. Focus in another frame means the person moved on.
      if (!event.data.loaded && activatedRef.current && isFocusInCard()) {
        postToFrame(iframe, { type: PREVIEW_MESSAGE_TYPE, action: "activate" });
      }
    };
    window.addEventListener("message", onMessage);
    const unsubscribeTheme = subscribeAppTheme(postTheme);
    // The frame may have loaded before hydration, so ask for its state.
    postToFrame(iframe, { type: PREVIEW_MESSAGE_TYPE, action: "sync" });
    return () => {
      window.removeEventListener("message", onMessage);
      unsubscribeTheme();
    };
  }, [fitContent]);

  const send = (action: PreviewCommandMessage["action"]) => {
    sendToFrame(ref.current, action);
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const doc = viewport.ownerDocument;
    const card = viewport.closest("[data-preview-card]") ?? viewport;
    const isInCard = (target: EventTarget | null) => {
      return target instanceof Node && card.contains(target);
    };
    let frameActive = false;
    // The card shows an interaction with it before the page reports that it
    // scrolls, so the brand border does not flicker as focus leaves the page.
    const updateActive = () => {
      onActiveChange(activatedRef.current || frameActive);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== ref.current?.contentWindow) return;
      if (!isPreviewFrameMessage(event.data)) return;
      // The person scrolled the inactive page horizontally. The card takes
      // focus from another frame, as a click on the card does.
      if (event.data.action === "activate") {
        if (card instanceof HTMLElement && isFocusInOtherFrame(card)) {
          card.focus({ preventScroll: true });
          return;
        }
        activate();
        return;
      }
      // An Escape that the page doesn't handle makes it inactive, as a touch on
      // the docs page does. Focus stays in the page.
      if (event.data.action === "escape") {
        postDeactivate();
        return;
      }
      if (event.data.action !== "active") return;
      frameActive = event.data.active;
      // Focus can move from the frame to another preview frame without an event
      // in this document, which also means the person moved on from the card.
      if (!frameActive && !isInCard(doc.activeElement)) {
        activatedRef.current = false;
      }
      updateActive();
    };
    const activate = () => {
      activatedRef.current = true;
      updateActive();
      sendToFrame(ref.current, "activate");
    };
    activateRef.current = activate;
    const postDeactivate = () => {
      activatedRef.current = false;
      updateActive();
      sendToFrame(ref.current, "deactivate");
    };
    const deactivate = () => {
      if (!activatedRef.current) return;
      postDeactivate();
    };
    const onFocusIn = (event: FocusEvent) => {
      if (isInCard(event.target)) {
        activate();
        return;
      }
      deactivate();
    };
    // A touch on the docs page can scroll it without taking focus from the
    // frame, which would keep the frame active. A touch on the card can also
    // scroll the page, so only its click activates the frame.
    const onPointerDown = (event: PointerEvent) => {
      if (isInCard(event.target)) return;
      if (event.pointerType !== "mouse" && isInCard(doc.activeElement)) {
        postDeactivate();
        return;
      }
      deactivate();
    };
    // A touch on the card that scrolls the page cancels the pointer instead of
    // clicking, so the person moved on as with a touch on the docs page.
    const onPointerCancel = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      if (!isInCard(event.target)) return;
      postDeactivate();
    };
    // A click on an element that already has focus moves no focus.
    const onClick = () => activate();
    // An Escape on the card outside the frame, such as on its top bar, makes
    // the frame inactive too.
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isInCard(event.target)) return;
      onUnhandledEscape(event, doc, postDeactivate);
    };
    // Another key there makes the frame active again, as a key in the frame
    // does. An Escape leaves the frame as it is, so the frame doesn't become
    // active only for the listener above to end it.
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (!event.isTrusted) return;
      if (event.key === "Escape") return;
      if (activatedRef.current) return;
      if (!isInCard(event.target)) return;
      activate();
    };
    // A click in another preview frame moves focus to it without a pointer or
    // focus event in this document. Switching apps keeps focus in the card.
    let blurTimeout = 0;
    const onBlur = () => {
      clearTimeout(blurTimeout);
      blurTimeout = window.setTimeout(() => {
        if (isInCard(doc.activeElement)) return;
        deactivate();
      });
    };
    // Focus can already be in the card, such as when a link to it moved focus
    // there before it hydrated.
    if (isInCard(doc.activeElement)) {
      activate();
    }
    window.addEventListener("message", onMessage);
    doc.addEventListener("pointerdown", onPointerDown, true);
    doc.addEventListener("pointercancel", onPointerCancel, true);
    doc.addEventListener("focusin", onFocusIn, true);
    doc.addEventListener("keydown", onKeyDownCapture, true);
    window.addEventListener("blur", onBlur);
    // An Ariakit popup stops the Escape that closes it on the document, so this
    // listener on the window doesn't get that one.
    window.addEventListener("keydown", onKeyDown);
    // iOS Safari clicks on a tap only when an ancestor of the target below the
    // body listens to clicks, so the listener is on the card.
    card.addEventListener("click", onClick);
    return () => {
      clearTimeout(blurTimeout);
      activateRef.current = undefined;
      window.removeEventListener("message", onMessage);
      doc.removeEventListener("pointerdown", onPointerDown, true);
      doc.removeEventListener("pointercancel", onPointerCancel, true);
      doc.removeEventListener("focusin", onFocusIn, true);
      doc.removeEventListener("keydown", onKeyDownCapture, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("keydown", onKeyDown);
      card.removeEventListener("click", onClick);
    };
  }, [onActiveChange]);

  const activate = () => activateRef.current?.();

  // A page can open its popup after the frame loads, so the card waits for
  // both.
  const ready = loaded && !opening;

  // An embedded page reports its load with whether it is still opening its
  // popup. The card can miss the first report, and the load event can come
  // before the next one, so the load event would show the page too early.
  // https://github.com/ariakit/ariakit/issues/8429
  const onLoad = () => {
    const doc = ref.current?.contentDocument;
    if (doc?.documentElement.hasAttribute("data-preview-embedded")) return;
    setLoaded(true);
  };

  return {
    ref,
    viewportRef,
    location,
    ready,
    onLoad,
    popupRoom,
    history,
    send,
    activate,
  };
}

interface PreviewCardBrowserControlsProps {
  frame: PreviewFrame;
  /** Whether the controls are in the top bar of a tile. */
  tile?: boolean;
  /** Called before a button goes to a page of the preview or reloads it. */
  onNavigate: () => void;
}

function PreviewCardBrowserControls({
  frame,
  tile,
  onNavigate,
}: PreviewCardBrowserControlsProps) {
  const { history } = frame;
  const send: PreviewFrame["send"] = (action) => {
    onNavigate();
    frame.send(action);
  };
  return (
    <>
      <ButtonGroup
        aria-label="Navigation"
        $rounded="xl"
        // A tile would square the nested corners. See the toolbar.
        $forceRounded={tile}
        $p={0}
        $joined={false}
        $gap="xs"
        $layer="transparent"
        className={tile ? "my-1.5 flex-none" : undefined}
      >
        <Tooltip text="Back">
          <Button
            aria-label="Back"
            // Keeps focus when going back reaches the first entry.
            accessibleWhenDisabled
            disabled={!history.canGoBack}
            onClick={() => send("back")}
            $ink={80}
          >
            <ButtonSlot>
              <ArrowLeftIcon />
            </ButtonSlot>
          </Button>
        </Tooltip>
        <Tooltip text="Forward">
          <Button
            aria-label="Forward"
            accessibleWhenDisabled
            disabled={!history.canGoForward}
            onClick={() => send("forward")}
            $ink={80}
          >
            <ButtonSlot>
              <ArrowRightIcon />
            </ButtonSlot>
          </Button>
        </Tooltip>
        <Tooltip text="Reload">
          <Button aria-label="Reload" onClick={() => send("reload")} $ink={80}>
            <ButtonSlot>
              <RotateCwIcon />
            </ButtonSlot>
          </Button>
        </Tooltip>
      </ButtonGroup>
      <InputGroup
        // In a tile, the field keeps the default corners of a field.
        $rounded={tile ? undefined : "full"}
        $forceRounded={tile}
        $border={false}
        // The card is already white in light mode, where lightening would hide
        // the address bar.
        $lighten={false}
        $lightnessOffset
        className={cx("min-w-0 flex-1", tile && "ms-1.5 me-1")}
      >
        <InputSlot aria-hidden $ink={60}>
          <GlobeIcon />
        </InputSlot>
        <Input
          readOnly
          aria-label="Address"
          value={getAddress(frame.location)}
        />
      </InputGroup>
    </>
  );
}

interface PreviewCardViewportProps {
  /**
   * Whether the preview scrolls instead of the page.
   */
  active: boolean;
  /** Whether the panel of the card covers the preview. */
  covered: boolean;
  frame: PreviewFrame;
  title: string;
  href: string;
  fullscreen?: boolean;
  minHeight?: string;
  /** Whether the card is a tile of a gallery grid. */
  tile?: boolean;
  /** Whether the handle can resize the preview. */
  resizable?: boolean;
}

/**
 * Returns the class that sets the fallback height of a frame, for a page that
 * doesn't report the height of its content, such as a page with an app shell or
 * an open popup, or a page from an older Next.js deploy.
 */
function getFallbackHeight({
  fullscreen,
  minHeight,
}: Pick<PreviewCardViewportProps, "fullscreen" | "minHeight">) {
  // The card sets the variable to the minimum height of the example.
  if (minHeight) {
    return "[--preview-frame-height:var(--preview-card-min-height)]";
  }
  // The Ariakit UI spacing scale follows the font size, so the heights are in
  // rem.
  if (fullscreen) return "[--preview-frame-height:40rem]";
  return "[--preview-frame-height:25rem]";
}

function PreviewCardViewport({
  active,
  covered,
  frame,
  title,
  href,
  fullscreen,
  minHeight,
  tile,
  resizable,
}: PreviewCardViewportProps) {
  const { ref, viewportRef, ready, onLoad, activate } = frame;
  const near = useNearViewport(ref);
  // The first page shows the loader until it's ready, as the server renders the
  // card. A reload or a navigation in the frame shows the loader only when the
  // next page takes a while, and the frame waits for the loader to go away.
  const [shown, setShown] = useState(false);
  if (ready && !shown) {
    setShown(true);
  }
  const reloading = usePreviewLoading(shown && !ready);
  const loading = shown ? reloading : !ready;
  return (
    <PreviewCardStage
      covered={covered}
      measuring={near}
      onResize={activate}
      tile={tile}
      resizable={resizable}
    >
      {({ viewportId, resizing }) => (
        <Frame
          ref={viewportRef}
          id={viewportId}
          // A tile is the window, so its viewport has no edge or corners. The
          // brand ring of the tile shows that the preview scrolls.
          $border={!tile}
          $borderType="ring"
          // The brand border shows that the preview scrolls, not the page.
          $edge={active && !tile ? "brand" : undefined}
          $edgeRaw={active && !tile}
          $rounded={tile ? "none" : undefined}
          $layer="canvas"
          $p="none"
          className={[
            // The rows pass a limited window height down to the frame.
            "grid grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-clip",
            // A preview grid gives inline previews and frames the same minimum
            // height. On a screen shorter than it, the viewport extends past
            // the limited window, so the frame inside isn't clipped.
            "min-h-(--preview-card-min-height,auto)",
          ].join(" ")}
        >
          {/* The page script in preview-card.astro can hold the size of the frame
              with a style on this box during a sidebar fold, before the card
              hydrates. React renders no style here. */}
          <div
            suppressHydrationWarning
            data-loading={loading ? "" : undefined}
            aria-busy={!ready}
            className={[
              "group/preview grid grid-cols-1 grid-rows-[minmax(0,1fr)] *:[grid-area:1/1]",
              // The frame fills this box, and so does the loader, which then
              // shows where the page centers the example. A frame taller than a
              // limited window shrinks to its row, and its page scrolls in it.
              "max-h-full",
              // The box keeps the minimum height of the card. The height that a
              // grid row adds goes below it, as in an inline preview, so the
              // example stays in place when the row changes. A fullscreen page,
              // such as an app shell, fills the whole card. A page in a tile
              // fills the tile, as tall as the tallest tile in its row, and
              // keeps the minimum height in a shorter window, where the
              // viewport scrolls.
              tile ? "self-stretch" : "self-start",
              fullscreen
                ? "min-h-full"
                : tile
                  ? "min-h-[max(100%,var(--preview-card-min-height,0px))]"
                  : "min-h-[var(--preview-card-min-height,100%)]",
              getFallbackHeight({ fullscreen, minHeight }),
            ].join(" ")}
          >
            {/* The page script in preview-card.astro sets the width of the frame,
                often before the card hydrates, and the card sets its height from
                the page. React renders no style here, so the style attribute is
                not a mismatch. */}
            <iframe
              ref={ref}
              suppressHydrationWarning
              data-preview-frame
              src={href}
              title={title}
              loading="lazy"
              onLoad={onLoad}
              className={cx(
                "block w-full border-0 bg-transparent transition-opacity",
                "h-(--preview-frame-height)",
                // The frame fills its box between the minimum height and the
                // limited window height.
                "max-h-full min-h-full",
                (!ready || loading) && "opacity-0",
                // Without scripts, nothing reports the load, so the frame shows
                // right away.
                "noscript:opacity-100!",
              )}
            />
            {/* Keeps a drag from the handle out of the frame. Pointer-events on
                the frame could leave Chrome sending the wheel to the docs page.
                It is positioned to stay above the frame while it fades in.
                https://github.com/ariakit/ariakit/issues/8054 */}
            {resizing && (
              <div aria-hidden className="relative cursor-ew-resize" />
            )}
            <div
              aria-hidden
              className={[
                "pointer-events-none hidden place-items-center",
                "group-data-loading/preview:grid",
                "noscript:hidden!",
              ].join(" ")}
            >
              <PreviewLoader />
            </div>
          </div>
        </Frame>
      )}
    </PreviewCardStage>
  );
}

interface PreviewCardInlineProps {
  /**
   * Whether the example scrolls instead of the page.
   */
  active: boolean;
  /** Whether the panel of the card covers the example. */
  covered: boolean;
  children?: ReactNode;
  /**
   * Called when the example starts or stops scrolling instead of the page.
   */
  onActiveChange: (active: boolean) => void;
  /** Whether the card is a tile of a gallery grid. */
  tile?: boolean;
  /** Whether the handle can resize the preview. */
  resizable?: boolean;
}

/** Renders an example directly in the card, without an iframe. */
function PreviewCardInline({
  active,
  covered,
  children,
  onActiveChange,
  tile,
  resizable,
}: PreviewCardInlineProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const activate = useInactiveScroll(viewportRef, onActiveChange);
  useScrollportHeight(viewportRef);
  return (
    <PreviewCardStage
      covered={covered}
      onResize={activate}
      tile={tile}
      resizable={resizable}
    >
      {({ viewportId }) => (
        // The card text matches the font size of the preview page. It also makes
        // the em-based padding reach the 1rem frame cap, so the example keeps
        // its own corner radius instead of a concentric one.
        <Frame
          ref={viewportRef}
          id={viewportId}
          // A click anywhere in the example moves focus into it, which lets it
          // scroll, like a click in a preview frame.
          tabIndex={-1}
          data-preview-inline
          $border={!tile}
          $borderType="ring"
          // The brand border shows that the example scrolls, not the page.
          $edge={active && !tile ? "brand" : undefined}
          $edgeRaw={active && !tile}
          $rounded={tile ? "none" : undefined}
          $layer="canvas"
          $p={8}
          className={[
            "grid grid-cols-1 place-items-center overflow-auto",
            "min-h-(--preview-card-min-height,auto)",
            // The example is centered only within the minimum height. The
            // height that a grid row adds goes below it, so the example stays
            // in place when its own height or its row changes, such as when a
            // tab shows a shorter file. A taller example sets the height of
            // the row, so it starts at the top and can scroll into view.
            "content-start",
            "grid-rows-[minmax(max-content,max(0px,var(--preview-card-min-height,0px)-2*var(--ak-frame-padding)))]",
            // The global island styles inherit the grid display, which would
            // size the example to its content. Without their boxes, the
            // example is a grid item that fits the card.
            "[&_:is(astro-island,astro-slot,astro-static-slot)]:contents!",
          ].join(" ")}
        >
          {children}
        </Frame>
      )}
    </PreviewCardStage>
  );
}

interface PreviewCardStageState {
  viewportId: string;
  resizing: boolean;
}

interface PreviewCardStageProps {
  children: (state: PreviewCardStageState) => ReactNode;
  /** Whether the panel of the card covers the stage. */
  covered: boolean;
  /**
   * Whether the stage follows the card width. See `usePreviewResize`.
   * @default true
   */
  measuring?: boolean;
  /**
   * Called when the person starts a drag or presses a key on the resize handle.
   */
  onResize?: () => void;
  /** Whether the card is a tile of a gallery grid. */
  tile?: boolean;
  /**
   * Whether the handle can resize the preview.
   * @default true
   */
  resizable?: boolean;
}

/**
 * Holds the preview viewport and the handle that resizes it. The viewport fills
 * the stage until the handle makes it narrower. In a tile, the handle is a bar
 * of its own at the end of the viewport.
 */
function PreviewCardStage({
  children,
  covered,
  measuring = true,
  onResize,
  tile,
  resizable = true,
}: PreviewCardStageProps) {
  const viewportId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const resize = usePreviewResize({
    stageRef,
    // In a tile, the handle is a bar in a column of its own beside the
    // viewport.
    barRef: tile ? barRef : undefined,
    measuring,
    onResize,
  });
  return (
    <div
      ref={stageRef}
      // For an inline example with a size container, a script sets the width of
      // the card on the stage in pixels, so the example's width doesn't follow
      // each layout of the page shell. The script sets it while the page
      // parses, before the card hydrates, so hydration ignores that difference.
      // See preview-inline-widths.ts.
      data-preview-stage
      suppressHydrationWarning
      // Parts of an example can show in a hidden stage, such as the buttons of
      // a carousel, which set their own visibility.
      inert={covered}
      // The rows pass a limited window height down to the viewport.
      className={cx(
        "relative grid grid-cols-1 grid-rows-[minmax(0,1fr)]",
        // The preview keeps its state and its size under the panel, out of the
        // focus order and of the accessibility tree. It hides once the panel
        // has slid over it.
        covered &&
          "invisible isolate transition-[visibility] delay-320 motion-reduce:transition-none",
      )}
    >
      {tile && resizable && (
        // The room that a narrower preview leaves is a darker canvas with
        // dots. The canvas is a sibling of the preview, so the preview and
        // its handle keep the layer of the tile.
        <Pattern
          aria-hidden
          $kind="dots"
          $size={3}
          $opacity={16}
          $darken={0.5}
          className="absolute inset-0"
        />
      )}
      <div
        className={cx(
          "relative grid w-full max-w-full grid-rows-[minmax(0,1fr)] justify-self-start",
          // A hidden handle, such as on a touch screen, leaves an empty column.
          tile ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-1",
        )}
        style={
          resize.width == null
            ? undefined
            : { width: resize.width + resize.barWidth }
        }
      >
        {children({ viewportId, resizing: resize.resizing })}
        <PreviewCardResizeHandle
          resize={resize}
          viewportId={viewportId}
          barRef={tile ? barRef : undefined}
          tile={tile}
          resizable={resizable}
        />
      </div>
    </div>
  );
}

/**
 * Returns whether the element is near the viewport, with the same margin that
 * the page script uses to fix the width of offscreen preview frames.
 */
function useNearViewport(ref: RefObject<Element | null>) {
  const [near, setNear] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        setNear(entry.isIntersecting);
      },
      { rootMargin: PREVIEW_FRAME_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return near;
}

type PreviewResize = ReturnType<typeof usePreviewResize>;

interface UsePreviewResizeParams {
  stageRef: RefObject<HTMLElement | null>;
  /**
   * The bar of the handle, when it takes a column of its own beside the
   * viewport, as in a tile. The viewport is the stage less the bar.
   */
  barRef?: RefObject<HTMLElement | null>;
  measuring: boolean;
  onResize?: () => void;
}

/**
 * Keeps the width of a preview viewport between the narrowest phone width and
 * the full width of the stage element, less the bar of the handle when it has
 * one. A viewport at the full width follows the stage when the page resizes.
 * The stage is measured only while `measuring` is true, so offscreen cards do
 * not render on each step of a page resize.
 */
function usePreviewResize({
  stageRef,
  barRef,
  measuring,
  onResize,
}: UsePreviewResizeParams) {
  const dragRef = useRef<{ x: number; width: number; sign: number }>(null);
  const [stageWidth, setStageWidth] = useState<number>();
  const [barWidth, setBarWidth] = useState(0);
  const [width, setWidth] = useState<number | null>(null);
  const [resizing, setResizing] = useState(false);

  useEffect(() => {
    if (!measuring) return;
    const stage = stageRef.current;
    if (!stage) return;
    const bar = barRef?.current;
    // A new observer reports the current size, so the stage width catches up
    // with resizes that happened while the card was offscreen. The bar is
    // observed too, as it hides on a touch screen.
    const observer = new ResizeObserver(() => {
      const nextBarWidth = bar ? bar.getBoundingClientRect().width : 0;
      setBarWidth(nextBarWidth);
      setStageWidth(
        Math.floor(stage.getBoundingClientRect().width - nextBarWidth),
      );
    });
    observer.observe(stage);
    if (bar) {
      observer.observe(bar);
    }
    return () => observer.disconnect();
  }, [stageRef, barRef, measuring]);

  const maxWidth = stageWidth ?? 0;
  const minWidth = Math.min(MIN_VIEWPORT_WIDTH, maxWidth);
  const currentWidth = width == null ? maxWidth : Math.min(width, maxWidth);

  const resizeTo = (nextWidth: number) => {
    if (nextWidth >= maxWidth) {
      setWidth(null);
      return;
    }
    setWidth(Math.max(minWidth, Math.round(nextWidth)));
  };

  const startDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    // Keeps the drag from selecting text on the page.
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    // The prevented pointerdown does not move focus, but an active preview
    // checks that focus is in its stage.
    handle.focus({ preventScroll: true });
    onResize?.();
    dragRef.current = {
      x: event.clientX,
      width: currentWidth,
      sign: getInlineSign(handle),
    };
    setResizing(true);
  };

  const moveDrag = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    resizeTo(drag.width + (event.clientX - drag.x) * drag.sign);
  };

  const endDrag = () => {
    dragRef.current = null;
    setResizing(false);
  };

  return {
    width,
    barWidth,
    resizing,
    // The handle needs a measured card, and room to resize.
    enabled: maxWidth > MIN_VIEWPORT_WIDTH,
    minWidth,
    maxWidth,
    currentWidth,
    resizeTo,
    onResize,
    startDrag,
    moveDrag,
    endDrag,
  };
}

interface PreviewCardResizeHandleProps {
  resize: PreviewResize;
  viewportId: string;
  /** Takes the element of the handle when it is the bar of a tile. */
  barRef?: RefObject<HTMLDivElement | null>;
  /** Whether the handle is the bar at the end of the preview in a tile. */
  tile?: boolean;
  /** Whether the handle shows. */
  resizable?: boolean;
}

/**
 * A window splitter on the end edge of the preview viewport. Drag it or use the
 * arrow keys to resize the viewport. Home and End resize it to the narrowest
 * and the full width. A double click restores the full width.
 */
function PreviewCardResizeHandle({
  resize,
  viewportId,
  barRef,
  tile,
  resizable,
}: PreviewCardResizeHandleProps) {
  const { minWidth, maxWidth, currentWidth, resizeTo } = resize;

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? RESIZE_STEP * 10 : RESIZE_STEP;
    const sign = getInlineSign(event.currentTarget);
    switch (event.key) {
      case "ArrowLeft":
        resizeTo(currentWidth - step * sign);
        break;
      case "ArrowRight":
        resizeTo(currentWidth + step * sign);
        break;
      case "Home":
        resizeTo(minWidth);
        break;
      case "End":
        resizeTo(maxWidth);
        break;
      default:
        return;
    }
    event.preventDefault();
    resize.onResize?.();
  };

  return (
    <div
      ref={barRef}
      role="separator"
      tabIndex={0}
      aria-label="Resize preview"
      aria-orientation="vertical"
      aria-controls={viewportId}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      aria-valuenow={currentWidth}
      aria-valuetext={`${currentWidth} pixels wide`}
      data-enabled={resize.enabled || undefined}
      data-resizing={resize.resizing || undefined}
      onKeyDown={onKeyDown}
      onPointerDown={resize.startDrag}
      onPointerMove={resize.moveDrag}
      onPointerUp={resize.endDrag}
      onPointerCancel={resize.endDrag}
      onLostPointerCapture={resize.endDrag}
      onDoubleClick={() => resizeTo(maxWidth)}
      className={cx(
        "group/resize grid place-items-center",
        "cursor-ew-resize touch-none outline-none",
        tile
          ? // The bar of a tile has the surface of the tile and a line between
            // it and the preview. Its column is there from the first paint, so
            // the preview doesn't get narrower when the card hydrates.
            "relative w-3 border-s border-(--tile-edge) bg-(--ak-layer) hover:bg-(--tile-push) data-resizing:bg-(--tile-push)"
          : [
              // Centers the grip on the 1-step card padding at the full width,
              // though the grip is as wide as the padding. The hit area
              // overlaps the frame by 1.5 steps, less than a classic scrollbar
              // at the end edge of the frame.
              "absolute inset-y-0 -inset-e-2.5 z-1 w-4",
              // The handle renders from the start and shows once the card has
              // room to resize. Inserting it later would match broad :has()
              // rules of the page shell, which restyles the whole page as each
              // card hydrates.
              "not-data-enabled:hidden",
            ],
        // A card that keeps its width still names its viewport with a hidden
        // handle. Its column then has no width.
        !resizable && "hidden!",
        // On touch screens, the handle would take swipes at the card edge.
        "pointer-coarse:hidden!",
      )}
    >
      <Frame
        render={<span />}
        $rounded="full"
        $forceRounded
        $p="none"
        $contrast
        className={[
          "h-10 w-1 transition-[height] duration-150",
          "group-hover/resize:h-14 group-data-resizing/resize:h-14",
          "group-focus-visible/resize:h-14 group-focus-visible/resize:outline-2",
          "group-focus-visible/resize:outline-offset-2 ak-outline ak-outline-brand",
        ].join(" ")}
      />
    </div>
  );
}

/**
 * Returns 1 when the inline end of the element is on the right, and -1 when it
 * is on the left.
 */
function getInlineSign(element: Element) {
  return getComputedStyle(element).direction === "rtl" ? -1 : 1;
}

function sendToFrame(
  iframe: HTMLIFrameElement | null,
  action: PreviewCommandMessage["action"],
) {
  if (!iframe) return;
  postToFrame(iframe, { type: PREVIEW_MESSAGE_TYPE, action });
}

function isWebUrl(href: string) {
  if (!URL.canParse(href)) return false;
  const { protocol } = new URL(href);
  return protocol === "http:" || protocol === "https:";
}

function getAddress(location: string) {
  const url = new URL(location, "http://localhost");
  return `${url.pathname}${url.search}${url.hash}`;
}

function getScrollParent(element: Element) {
  let parent = element.parentElement;
  while (parent) {
    const { overflowY } = getComputedStyle(parent);
    const scrollable = /auto|scroll/.test(overflowY);
    if (scrollable && parent.scrollHeight > parent.clientHeight) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return element.ownerDocument.scrollingElement;
}

type WheelDelta = Pick<PreviewScrollMessage, "deltaX" | "deltaY" | "deltaMode">;

/**
 * Scrolls the page around an inactive preview with a wheel event that the
 * preview received over one of its own scroll containers.
 */
function scrollPage(element: Element, wheel: WheelDelta) {
  const scrollParent = getScrollParent(element);
  if (!scrollParent) return;
  const getDelta = (delta: number, pageSize: number) => {
    if (wheel.deltaMode === WheelEvent.DOM_DELTA_LINE) {
      return delta * WHEEL_LINE_HEIGHT;
    }
    if (wheel.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
      return delta * pageSize;
    }
    return delta;
  };
  scrollParent.scrollBy({
    left: getDelta(wheel.deltaX, scrollParent.clientWidth),
    top: getDelta(wheel.deltaY, scrollParent.clientHeight),
    behavior: "instant",
  });
}

/**
 * Returns whether the element keeps wheel scrolling from reaching the page. A
 * container with contained overscroll, such as a popover, does so even when its
 * content fits.
 */
function isScrollContainer(element: Element) {
  const style = getComputedStyle(element);
  const scrollsY =
    /auto|scroll/.test(style.overflowY) &&
    (element.scrollHeight > element.clientHeight ||
      style.overscrollBehaviorY !== "auto");
  const scrollsX =
    /auto|scroll/.test(style.overflowX) &&
    (element.scrollWidth > element.clientWidth ||
      style.overscrollBehaviorX !== "auto");
  return scrollsY || scrollsX;
}

/**
 * Returns a function that tells the direction of the wheel gesture that an
 * event belongs to. A gesture is a run of events close in time, such as a swipe
 * on a trackpad with its momentum. It scrolls horizontally once it moved more
 * sideways than up or down, so a vertical swipe that drifts sideways still
 * scrolls the page. Trackpads start a gesture with deltas of a pixel or two, so
 * a gesture that leans sideways stays undecided until it moves further.
 */
function createWheelGesture() {
  let movedX = 0;
  let movedY = 0;
  let time = Number.NEGATIVE_INFINITY;
  return (event: WheelEvent) => {
    if (event.timeStamp - time > 200) {
      movedX = 0;
      movedY = 0;
    }
    time = event.timeStamp;
    // Browsers on Windows and Linux can report a wheel with Shift, which
    // scrolls horizontally, as a vertical delta.
    const shifted = event.shiftKey && !event.deltaX;
    // Lines and pages are whole steps of a mouse wheel.
    const scale =
      event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : WHEEL_LINE_HEIGHT;
    movedX += Math.abs(shifted ? event.deltaY : event.deltaX) * scale;
    movedY += Math.abs(shifted ? 0 : event.deltaY) * scale;
    if (movedX <= movedY) return "vertical";
    if (movedX < 10) return "undecided";
    return "horizontal";
  };
}

/**
 * Returns the value of a search field, or an empty string for other targets.
 */
function getSearchValue(target: EventTarget | null) {
  if (!(target instanceof HTMLInputElement)) return "";
  if (target.type !== "search") return "";
  return target.value;
}

/**
 * Calls `callback` for a key press that is an Escape that nothing on the page
 * handles, which makes a preview inactive. The browser closes a modal dialog or
 * a popover, and clears a search field, with an Escape that the page doesn't
 * prevent, after the keydown event. The script of a preview frame checks the
 * same. See preview-embed.ts.
 */
function onUnhandledEscape(
  event: KeyboardEvent,
  doc: Document,
  callback: () => void,
) {
  if (!event.isTrusted) return;
  if (event.key !== "Escape") return;
  if (event.defaultPrevented) return;
  // The Escape cancels the composition of an input method. Safari can send the
  // key after compositionend, with the keyCode of an input method.
  if (event.isComposing) return;
  if (event.keyCode === 229) return;
  // A browser that doesn't parse a selector counts the Escape as unhandled.
  const matchesAny = (selector: string) => {
    try {
      return !!doc.querySelector(selector);
    } catch {
      return false;
    }
  };
  if (matchesAny(":modal")) return;
  if (matchesAny(":popover-open:not([popover=manual i])")) return;
  const { target } = event;
  const value = getSearchValue(target);
  if (!value) {
    callback();
    return;
  }
  // A read-only field keeps its value, and not every browser clears one, so the
  // check waits until the browser is done.
  setTimeout(() => {
    if (getSearchValue(target) !== value) return;
    callback();
  });
}

/**
 * Returns whether focus is in a frame outside the card, such as another preview
 * frame. Going back to that frame moves no focus in this document, so a card
 * that a horizontal scroll activated without focus would stay active.
 */
function isFocusInOtherFrame(card: Element) {
  const focused = card.ownerDocument.activeElement;
  if (focused?.localName !== "iframe") return false;
  return !card.contains(focused);
}

/**
 * Returns whether the document shows classic scrollbars, which take room.
 * Stopping a scroll container would hide its scrollbar and reflow its content,
 * as on a laptop with a touch screen. Phones and tablets show overlay
 * scrollbars, which take none.
 */
function hasClassicScrollbars(doc: Document) {
  const probe = doc.createElement("div");
  probe.style.cssText =
    "position: fixed; width: 100px; height: 100px; overflow: scroll; visibility: hidden";
  doc.body.appendChild(probe);
  const classic = probe.offsetWidth > probe.clientWidth;
  probe.remove();
  return classic;
}

function hasScrollOverflow(element: Element) {
  const style = getComputedStyle(element);
  return (
    /auto|scroll/.test(style.overflowX) || /auto|scroll/.test(style.overflowY)
  );
}

/**
 * Publishes the height that an example can use in a card whose window has a
 * maximum height, as `--scrollport-height` on the viewport. Content that fits
 * in its scroll area, such as an expanded code block, then fits in the card
 * instead of on the screen. CSS can't subtract the bar of the card, whose
 * height follows its content, so the card measures it.
 */
function useScrollportHeight(viewportRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const card = viewport.closest<HTMLElement>("[data-preview-card]");
    if (!card) return;
    const properties = [
      "--scrollport-height",
      "--scrollport-start",
      "--scrollport-end",
    ];
    const update = () => {
      const maxHeight = Number.parseFloat(getComputedStyle(card).maxHeight);
      // Without a maximum height, the card grows with the example, and the page
      // is its scroll area.
      if (Number.isNaN(maxHeight)) {
        for (const property of properties) {
          viewport.style.removeProperty(property);
        }
        return;
      }
      const { paddingTop, paddingBottom } = getComputedStyle(viewport);
      const padding =
        Number.parseFloat(paddingTop) + Number.parseFloat(paddingBottom);
      // The bar, and the padding and edge of the window.
      const chrome = card.offsetHeight - viewport.offsetHeight;
      const height = Math.max(0, maxHeight - chrome - padding);
      viewport.style.setProperty("--scrollport-height", `${height}px`);
      // The sticky bars of the docs page don't cover the card.
      viewport.style.setProperty("--scrollport-start", "0px");
      viewport.style.setProperty("--scrollport-end", "0px");
    };
    update();
    // The maximum height follows the screen, even when the card keeps its
    // height, and the bar can wrap.
    const observer = new ResizeObserver(update);
    observer.observe(card);
    addEventListener("resize", update);
    return () => {
      observer.disconnect();
      removeEventListener("resize", update);
    };
  }, [viewportRef]);
}

/**
 * Lets an inline preview scroll only after a click, a tap, a key, or a focus
 * move in its card, or a horizontal scroll, as a preview frame does, and until
 * an Escape that the example doesn't handle. Until then, vertical wheel events
 * and touches over its scroll containers scroll the page, so scrolling the page
 * over the card does not get stuck in it. Reports whether the preview scrolls
 * to `onActiveChange`. Returns a function that activates the preview, such as
 * when the person resizes it with the handle.
 */
function useInactiveScroll(
  ref: RefObject<HTMLElement | null>,
  onActiveChange: (active: boolean) => void,
) {
  const activeRef = useRef(false);
  // Lets the returned function update the touch scroll lock and the card.
  const activeChangeRef = useRef<() => void>(undefined);

  useEffect(() => {
    const viewport = ref.current;
    if (!viewport) return;
    const doc = viewport.ownerDocument;
    // Controls in the card, such as the resize handle, keep focus while the
    // preview is active.
    const card = viewport.closest("[data-preview-card]") ?? viewport;
    // The preview stays active until a click or focus moves elsewhere. Focus
    // can also fall back to the body, such as when a focused button becomes
    // disabled, which keeps a preview frame active too.
    activeRef.current = card.contains(doc.activeElement);
    // A horizontal scroll activates the preview without moving focus, so focus
    // can stay on the docs page until it moves again.
    let scrollFocus: Element | null = null;
    const isInCard = (target: EventTarget | null) => {
      return target instanceof Node && card.contains(target);
    };
    const isActive = () => {
      if (!activeRef.current) return false;
      const focused = doc.activeElement;
      // A click in a preview frame moves focus to it without a pointer or focus
      // event in this document.
      if (!focused) return true;
      if (focused === doc.body) return true;
      if (focused === scrollFocus) return true;
      return card.contains(focused);
    };

    // A touch cannot pass its scrolling to the page like the wheel. On a touch
    // screen, an inactive preview stops its scroll containers, so the browser
    // scrolls the page. See base.css. The browser picks the scroller when a
    // touch starts, and iOS Safari cancels the touch if that scroller stops
    // during it, so the containers stop before any touch. This includes
    // containers whose content fits, since it can overflow later without a DOM
    // change, such as when the viewport rotates.
    const touchScreen = window.matchMedia("(any-pointer: coarse)");
    const scrollLocked = new Set<Element>();
    let lockable = false;
    const updateScrollLock = () => {
      const locked = lockable && !isActive();
      for (const element of scrollLocked) {
        if (locked && viewport.contains(element)) continue;
        element.removeAttribute("data-preview-scroll-lock");
        scrollLocked.delete(element);
      }
      if (!locked) return;
      for (const element of [viewport, ...viewport.querySelectorAll("*")]) {
        if (scrollLocked.has(element)) continue;
        if (!hasScrollOverflow(element)) continue;
        // Hydration would report the attribute on server-rendered containers as
        // a mismatch, so islands wait until they drop ssr. React can still be
        // hydrating then, which only development builds report.
        if (element.closest("astro-island[ssr]")) continue;
        element.setAttribute("data-preview-scroll-lock", "");
        scrollLocked.add(element);
      }
    };
    // Waits for focus to settle, and lets a burst of changes update the lock
    // and the card once.
    let updateFrame = 0;
    const scheduleUpdate = () => {
      if (updateFrame) return;
      updateFrame = requestAnimationFrame(() => {
        updateFrame = 0;
        updateScrollLock();
        onActiveChange(isActive());
      });
    };
    activeChangeRef.current = scheduleUpdate;
    // Scroll containers, such as popups, can appear in the example.
    const scrollLockObserver = new MutationObserver((records) => {
      const changed = records.some(
        (record) => record.attributeName !== "data-preview-scroll-lock",
      );
      if (!changed) return;
      scheduleUpdate();
    });
    const observeScrollLock = () => {
      scrollLockObserver.disconnect();
      lockable = touchScreen.matches && !hasClassicScrollbars(doc);
      if (lockable) {
        scrollLockObserver.observe(viewport, {
          attributes: true,
          childList: true,
          subtree: true,
        });
      }
      updateScrollLock();
    };

    // Runs in the capture phase, before the handle activates the preview.
    const updateActive = (event: Event) => {
      activeRef.current = isInCard(event.target);
      scrollFocus = null;
      scheduleUpdate();
    };
    // A horizontal scroll does not move the page, so an inactive preview keeps
    // it and becomes active, which lets it scroll vertically too. The card
    // takes focus from another frame, as a click on the card does.
    const activateFromScroll = () => {
      if (card instanceof HTMLElement && isFocusInOtherFrame(card)) {
        card.focus({ preventScroll: true });
        return;
      }
      activeRef.current = true;
      scrollFocus = doc.activeElement;
      scheduleUpdate();
    };
    // A touch or pen in the card can start a scroll of the page, so only the
    // click of a tap activates the preview. A tap that stops a scrolling page
    // does not click.
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && isInCard(event.target)) return;
      updateActive(event);
    };
    // A touch on the card outside the example that scrolls the page cancels the
    // pointer instead of clicking, so the person moved on as with a touch on
    // the docs page. A touch that scrolls the example keeps it active.
    const onPointerCancel = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      if (!isInCard(event.target)) return;
      if (event.target instanceof Node && viewport.contains(event.target)) {
        return;
      }
      activeRef.current = false;
      scheduleUpdate();
    };
    // iOS Safari clicks on a tap only when an ancestor of the target below the
    // body listens to clicks, so the listener is on the card.
    const onClick = () => {
      activeRef.current = true;
      scheduleUpdate();
    };
    // A key in the card makes the preview active again after an Escape or a
    // touch on the page left focus in it, as in a preview frame. It runs before
    // the Escape listener below.
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (!event.isTrusted) return;
      if (!isInCard(event.target)) return;
      activeRef.current = true;
      scrollFocus = null;
      scheduleUpdate();
    };
    // An Escape that the example doesn't handle makes the preview inactive, as
    // in a preview frame. Focus stays where it is.
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isInCard(event.target)) return;
      onUnhandledEscape(event, doc, () => {
        activeRef.current = false;
        scrollFocus = null;
        scheduleUpdate();
      });
    };
    const isInScrollContainer = (target: EventTarget | null) => {
      // The listener is on the viewport, so the target is in its document.
      let element = target instanceof Element ? target : null;
      while (element) {
        if (isScrollContainer(element)) return true;
        if (element === viewport) return false;
        element = element.parentElement;
      }
      return false;
    };
    // A container with contained overscroll, such as a popover, keeps a
    // horizontal scroll from its ancestors.
    const scrollsHorizontally = (target: EventTarget | null) => {
      let element = target instanceof Element ? target : null;
      while (element) {
        const style = getComputedStyle(element);
        if (/auto|scroll/.test(style.overflowX)) {
          if (element.scrollWidth > element.clientWidth) return true;
          if (style.overscrollBehaviorX !== "auto") return false;
        }
        if (element === viewport) return false;
        element = element.parentElement;
      }
      return false;
    };
    const getWheelDirection = createWheelGesture();
    const onWheel = (event: WheelEvent) => {
      if (isActive()) return;
      // Pinch zoom on trackpads sends wheel events with ctrlKey.
      if (event.ctrlKey) return;
      const direction = getWheelDirection(event);
      if (direction !== "vertical" && scrollsHorizontally(event.target)) {
        if (direction === "horizontal") {
          activateFromScroll();
          return;
        }
        // The first deltas of a horizontal gesture would scroll the page a few
        // pixels, so they scroll nothing until the direction is clear.
        // Preventing them, instead of letting them through, keeps the later
        // events of the gesture cancelable.
        event.preventDefault();
        return;
      }
      if (!isInScrollContainer(event.target)) return;
      event.preventDefault();
      scrollPage(viewport, event);
    };
    // A touch that scrolls the example or one of its containers, and moves more
    // sideways than up or down, activates the preview. Changing the overflow of
    // the scroller during the touch could cancel it in iOS Safari, as stopping
    // it does, so the preview becomes active once the touch ends.
    let touchStart: { target: Node; x: number; y: number } | null = null;
    let touchScrolled = false;
    const onTouchStart = (event: TouchEvent) => {
      touchScrolled = false;
      touchStart = null;
      // A pinch zoom with more fingers does not scroll a container.
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      if (!touch) return;
      if (!(event.target instanceof Node)) return;
      touchStart = { target: event.target, x: touch.clientX, y: touch.clientY };
    };
    const onScroll = (event: Event) => {
      if (!touchStart) return;
      if (!(event.target instanceof Element)) return;
      if (!event.target.contains(touchStart.target)) return;
      touchScrolled = true;
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length) return;
      const start = touchStart;
      const scrolled = touchScrolled;
      touchStart = null;
      touchScrolled = false;
      if (!start || !scrolled) return;
      if (isActive()) return;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const movedX = Math.abs(touch.clientX - start.x);
      const movedY = Math.abs(touch.clientY - start.y);
      if (movedX <= movedY) return;
      activateFromScroll();
    };
    observeScrollLock();
    // Focus can already be in the card, such as when a person tabbed into it
    // before it hydrated.
    onActiveChange(isActive());
    touchScreen.addEventListener("change", observeScrollLock);
    doc.addEventListener("pointerdown", onPointerDown, true);
    doc.addEventListener("pointercancel", onPointerCancel, true);
    doc.addEventListener("focusin", updateActive, true);
    doc.addEventListener("keydown", onKeyDownCapture, true);
    // An Ariakit popup stops the Escape that closes it on the document, so this
    // listener on the window doesn't get that one.
    window.addEventListener("keydown", onKeyDown);
    // Focus that moves to a preview frame blurs the window.
    window.addEventListener("blur", scheduleUpdate);
    // A media query can make an element a scroll container.
    window.addEventListener("resize", scheduleUpdate);
    card.addEventListener("click", onClick, true);
    viewport.addEventListener("wheel", onWheel, { passive: false });
    viewport.addEventListener("touchstart", onTouchStart, { passive: true });
    // Scroll events on elements don't bubble, so the listener captures them.
    viewport.addEventListener("scroll", onScroll, true);
    viewport.addEventListener("touchend", onTouchEnd);
    viewport.addEventListener("touchcancel", onTouchEnd);
    return () => {
      cancelAnimationFrame(updateFrame);
      scrollLockObserver.disconnect();
      activeChangeRef.current = undefined;
      for (const element of scrollLocked) {
        element.removeAttribute("data-preview-scroll-lock");
      }
      touchScreen.removeEventListener("change", observeScrollLock);
      doc.removeEventListener("pointerdown", onPointerDown, true);
      doc.removeEventListener("pointercancel", onPointerCancel, true);
      doc.removeEventListener("focusin", updateActive, true);
      doc.removeEventListener("keydown", onKeyDownCapture, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      card.removeEventListener("click", onClick, true);
      viewport.removeEventListener("wheel", onWheel);
      viewport.removeEventListener("touchstart", onTouchStart);
      viewport.removeEventListener("scroll", onScroll, true);
      viewport.removeEventListener("touchend", onTouchEnd);
      viewport.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [ref, onActiveChange]);

  return () => {
    activeRef.current = true;
    activeChangeRef.current?.();
  };
}
