import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { createSignal, onSettled } from "solid-js";

const tooltipId = "tooltip-repro";
const portalSelector = `[id="portal/${tooltipId}"]`;

const dialogStyle = {
  "align-items": "flex-start",
  background: "white",
  border: "1px solid",
  color: "black",
  display: "flex",
  "flex-direction": "column",
  gap: "16px",
  inset: "48px",
  padding: "24px",
  position: "fixed",
  "z-index": 50,
} satisfies JSX.CSSProperties;

const playerStyle = {
  background: "white",
  color: "black",
  display: "flex",
  gap: "8px",
  padding: "24px",
} satisfies JSX.CSSProperties;

// The buttons keep their height in the fullscreen player, so each popup opens
// below its button, and not at the bottom edge of the screen.
const moviePlayerStyle = {
  ...playerStyle,
  "align-items": "flex-start",
} satisfies JSX.CSSProperties;

// The popups have the z-index of the dialog, so they render above it when their
// portal nodes are next to the dialog.
const popupStyle = {
  background: "white",
  border: "1px solid",
  color: "black",
  display: "flex",
  gap: "8px",
  padding: "8px",
  "z-index": 50,
} satisfies JSX.CSSProperties;

function exitFullscreen() {
  if (!document.fullscreenElement) return;
  void document.exitFullscreen();
}

function getPortalCount() {
  return document.querySelectorAll(portalSelector).length;
}

function createPortalCount() {
  const [count, setCount] = createSignal(0);

  onSettled(() => {
    const update = () => setCount(getPortalCount());
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  });

  return count;
}

// The player is inside the default portal node of the modal dialog. When the
// player enters fullscreen, the fullscreen element is a descendant of that
// portal node, so the portal node can't move into it.
// https://github.com/ariakit/ariakit/issues/7758
function VideoDialog() {
  let playerRef: HTMLDivElement | undefined;
  const [open, setOpen] = createSignal(false);

  const enterFullscreen = () => {
    void playerRef?.requestFullscreen();
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open video
      </button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Video</Ariakit.DialogHeading>
        <div
          ref={(element) => {
            playerRef = element;
          }}
          role="group"
          aria-label="Player"
          style={playerStyle}
        >
          <button type="button" onClick={enterFullscreen}>
            Player fullscreen
          </button>
          <button type="button" onClick={exitFullscreen}>
            Exit player fullscreen
          </button>
        </div>
        <Ariakit.DialogDismiss>Close video</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}

// The popups are inside the player, but their portal nodes are children of the
// portal node of the modal dialog, outside the player. The browser shows only
// the fullscreen element and its descendants, so the popups must render inside
// the player while it is in fullscreen.
// https://github.com/ariakit/ariakit/issues/7761
function MovieDialog() {
  let playerRef: HTMLDivElement | undefined;
  const [open, setOpen] = createSignal(false);
  const [quality, setQuality] = createSignal("Auto");
  const [captions, setCaptions] = createSignal("Off");

  const enterFullscreen = () => {
    void playerRef?.requestFullscreen();
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open movie
      </button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Movie</Ariakit.DialogHeading>
        <div
          ref={(element) => {
            playerRef = element;
          }}
          role="group"
          aria-label="Movie player"
          style={moviePlayerStyle}
        >
          <button type="button" onClick={enterFullscreen}>
            Movie fullscreen
          </button>
          <button type="button" onClick={exitFullscreen}>
            Exit movie fullscreen
          </button>
          <Ariakit.PopoverProvider>
            <Ariakit.PopoverDisclosure>Quality</Ariakit.PopoverDisclosure>
            {/* This popup stays mounted while it is hidden, so its portal node
                exists before the player enters fullscreen. */}
            <Ariakit.Popover portal aria-label="Quality" style={popupStyle}>
              <button type="button" onClick={() => setQuality("High")}>
                High
              </button>
              <button type="button" onClick={() => setQuality("Low")}>
                Low
              </button>
            </Ariakit.Popover>
          </Ariakit.PopoverProvider>
          <Ariakit.PopoverProvider>
            <Ariakit.PopoverDisclosure>Captions</Ariakit.PopoverDisclosure>
            {/* This popup mounts when it opens, so its portal node can mount
                while the player is in fullscreen. */}
            <Ariakit.Popover
              portal
              unmountOnHide
              aria-label="Captions"
              style={popupStyle}
            >
              <button type="button" onClick={() => setCaptions("English")}>
                English
              </button>
              <button type="button" onClick={() => setCaptions("Spanish")}>
                Spanish
              </button>
            </Ariakit.Popover>
          </Ariakit.PopoverProvider>
          <div role="status" aria-label="Playback">
            Quality: {quality()}. Captions: {captions()}.
          </div>
        </div>
        <Ariakit.DialogDismiss>Close movie</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}

// The movie dialog is nested in the library dialog, so the portal node of the
// movie dialog is a nested portal node that contains the fullscreen player. A
// portal node can't move into its own descendant, so it must keep its place.
// https://github.com/ariakit/ariakit/issues/7761
function LibraryDialog() {
  const [open, setOpen] = createSignal(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open library
      </button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Library</Ariakit.DialogHeading>
        <MovieDialog />
        <Ariakit.DialogDismiss>Close library</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}

export default function Example() {
  let fullscreenHostRef: HTMLDivElement | undefined;
  const [fullscreenHostMounted, setFullscreenHostMounted] = createSignal(true);
  const [mounted, setMounted] = createSignal(true);
  const [open, setOpen] = createSignal(false);
  const [pinnedOpen, setPinnedOpen] = createSignal(false);
  const [showSecond, setShowSecond] = createSignal(false);
  const [slot, setSlot] = createSignal<HTMLElement | null>(null);
  const portalCount = createPortalCount();

  const enterFullscreen = () => {
    void fullscreenHostRef?.requestFullscreen();
  };

  // The page itself is the fullscreen element, so the fullscreen element
  // contains the body, and the default portal nodes are already visible there.
  // https://github.com/ariakit/ariakit/issues/7763
  const enterPageFullscreen = () => {
    void document.documentElement.requestFullscreen();
  };

  return (
    <section
      aria-label="Portal leak repro"
      style={{
        "align-items": "flex-start",
        background: "white",
        color: "black",
        display: "flex",
        "flex-direction": "column",
        gap: "16px",
        "min-height": "240px",
        padding: "24px",
      }}
    >
      {fullscreenHostMounted() && (
        <div
          ref={(element) => {
            fullscreenHostRef = element;
          }}
          style={{
            "align-items": "flex-start",
            background: "white",
            color: "black",
            display: "flex",
            "flex-direction": "column",
            gap: "16px",
            padding: "24px",
          }}
        >
          <div style={{ display: "flex", "flex-wrap": "wrap", gap: "8px" }}>
            <button type="button" onClick={enterFullscreen}>
              Enter fullscreen
            </button>
            <button type="button" onClick={enterPageFullscreen}>
              Enter page fullscreen
            </button>
            <button type="button" onClick={exitFullscreen}>
              Exit fullscreen
            </button>
            <button type="button" onClick={() => setPinnedOpen(true)}>
              Pin tooltip
            </button>
            <button type="button" onClick={() => setMounted(false)}>
              Unmount tooltip
            </button>
            <button type="button" onClick={() => setMounted(true)}>
              Mount tooltip
            </button>
            <button
              type="button"
              onClick={() => setFullscreenHostMounted(false)}
            >
              Unmount fullscreen host
            </button>
            <button type="button" onClick={() => setShowSecond(true)}>
              Show second tooltip
            </button>
          </div>
          <div role="status" aria-label="Portal containers">
            Portal containers: {portalCount()}
          </div>
          <Ariakit.TooltipProvider>
            <Ariakit.TooltipAnchor<"button">
              render={(props) => <button {...props} type="button" />}
            >
              Hover me
            </Ariakit.TooltipAnchor>
            <Ariakit.Tooltip>Fullscreen tooltip</Ariakit.Tooltip>
          </Ariakit.TooltipProvider>
          {showSecond() && (
            <Ariakit.TooltipProvider>
              <Ariakit.TooltipAnchor<"button">
                render={(props) => <button {...props} type="button" />}
              >
                Second anchor
              </Ariakit.TooltipAnchor>
              <Ariakit.Tooltip>Second tooltip</Ariakit.Tooltip>
            </Ariakit.TooltipProvider>
          )}
        </div>
      )}
      {mounted() && (
        <Ariakit.TooltipProvider
          open={open() || pinnedOpen()}
          setOpen={setOpen}
          timeout={0}
        >
          <Ariakit.TooltipAnchor<"button">
            render={(props) => <button {...props} type="button" />}
          >
            Hover target
          </Ariakit.TooltipAnchor>
          <Ariakit.Tooltip id={tooltipId} unmountOnHide>
            Tooltip content
          </Ariakit.Tooltip>
        </Ariakit.TooltipProvider>
      )}
      {/* The slot is an element of the app outside the fullscreen host. Only a
          default portal node follows the fullscreen element, so the slot and
          the portal node nested in it must keep their place. */}
      <div ref={setSlot} role="group" aria-label="Slot" />
      <Ariakit.Portal portalElement={slot()}>
        <p>Slot content</p>
        <Ariakit.Portal>
          <p>Nested content</p>
        </Ariakit.Portal>
      </Ariakit.Portal>
      <VideoDialog />
      <MovieDialog />
      <LibraryDialog />
    </section>
  );
}
