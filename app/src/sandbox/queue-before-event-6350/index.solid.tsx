import * as Ariakit from "@ariakit/solid";
import { queueBeforeEvent } from "@ariakit/utils";
import { createSignal, onCleanup } from "solid-js";

export default function Example() {
  let container: HTMLDivElement | undefined;
  let cancelAutoHide: (() => void) | undefined;
  const [status, setStatus] = createSignal("hidden");
  onCleanup(() => cancelAutoHide?.());

  const showShortcuts = () => {
    if (!container) return;
    setStatus("visible");
    cancelAutoHide = queueBeforeEvent(
      container,
      "mousedown",
      () => {
        cancelAutoHide = undefined;
        setStatus("auto-hidden");
      },
      30_000,
    );
  };

  const pinHint = () => {
    if (!cancelAutoHide) return;
    cancelAutoHide();
    cancelAutoHide = undefined;
    setStatus("pinned");
  };

  return (
    <div
      ref={(element) => {
        container = element;
      }}
    >
      <Ariakit.Button onClick={showShortcuts}>Show shortcuts</Ariakit.Button>
      <Ariakit.Button>New document</Ariakit.Button>
      {(status() === "visible" || status() === "pinned") && (
        <section aria-label="Keyboard shortcuts" onMouseEnter={pinHint}>
          <p>
            Press <kbd>Ctrl</kbd>+<kbd>N</kbd> to create a new document.
          </p>
        </section>
      )}
      <output>Status: {status()}</output>
    </div>
  );
}
