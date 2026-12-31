import { Command } from "@ariakit/solid/command";
import { Portal } from "@solidjs/web";
import { createSignal, For, createEffect, Show } from "solid-js";
import type { Setter } from "solid-js";

// An event built in another realm fails `instanceof` against every constructor
// of the window checking it, so the interface and the realm have to be read
// separately. The constructor name is comparable across realms, while
// `instanceof ownerWindow.Event` answers only the realm question.
function isPointerEvent(event: MouseEvent): event is PointerEvent {
  return "pointerId" in event;
}

function describeClickEvent(event: MouseEvent, element: Element) {
  // The window that owns the element is the realm a listener sitting next to it
  // checks against, and the one browsers build the click in. A missing
  // `defaultView` reports "other window" instead of falling back to the ambient
  // window, which is the realm the reported bug builds its event in and would
  // hide the difference this fixture exists to show.
  const ownerWindow = element.ownerDocument.defaultView;
  const realm =
    ownerWindow && event instanceof ownerWindow.Event
      ? "own window"
      : "other window";
  const pointer = isPointerEvent(event)
    ? `pointerId ${event.pointerId}, pointerType "${event.pointerType}"`
    : "no pointer members";

  return `${event.constructor.name}, ${realm}, ${pointer}`;
}

function describeClickMetadata(event: MouseEvent, element: Element) {
  const ownerWindow = element.ownerDocument.defaultView;
  const view =
    event.view === ownerWindow
      ? "own window"
      : event.view
        ? "other window"
        : "null";

  return `view ${view}, composed ${event.composed}`;
}

function createClickReporter(
  setEvents: Setter<string[]>,
  setMetadata: Setter<string[]>,
) {
  return (event: MouseEvent & { currentTarget: HTMLElement }) => {
    const description = describeClickEvent(event, event.currentTarget);
    setEvents((events) => [...events, description]);
    const metadata = describeClickMetadata(event, event.currentTarget);
    setMetadata((events) => [...events, metadata]);
  };
}

export default function Example() {
  const [clickEvents, setClickEvents] = createSignal<string[]>([]);
  const [clickMetadata, setClickMetadata] = createSignal<string[]>([]);
  const [frameClickEvents, setFrameClickEvents] = createSignal<string[]>([]);
  const [frameClickMetadata, setFrameClickMetadata] = createSignal<string[]>(
    [],
  );
  const [frameBody, setFrameBody] = createSignal<HTMLElement | null>(null);
  const [shadowRoot, setShadowRoot] = createSignal<ShadowRoot | null>(null);
  const [outerShadowClicks, setOuterShadowClicks] = createSignal(0);

  const setFrame = (frame: HTMLIFrameElement) => {
    // Solid refs run before the iframe has joined the document.
    queueMicrotask(() => setFrameBody(frame.contentDocument?.body ?? null));
  };

  const setShadowHost = (host: HTMLDivElement) => {
    setShadowRoot(host.attachShadow({ mode: "open" }));
  };

  createEffect(shadowRoot, (root) => {
    if (!root) return;
    const host = root.host;

    const onClick = (event: Event) => {
      if (!event.composedPath().includes(host)) return;
      setOuterShadowClicks((count) => count + 1);
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  });

  return (
    <main>
      <h1>Command keyboard click event</h1>

      {/* Use a div so `Command` synthesizes the click for Enter and Space.
          On a native button the browser dispatches the click. */}
      <Command<"div">
        role="button"
        render={(props) => <div {...props} />}
        onClick={createClickReporter(setClickEvents, setClickMetadata)}
      >
        Report click
      </Command>
      <h2 id="document-click-events">Document click events</h2>
      <ul aria-labelledby="document-click-events" aria-live="polite">
        <For each={clickEvents()}>
          {(description) => <li>{description}</li>}
        </For>
      </ul>
      <h2 id="document-click-metadata">Document click metadata</h2>
      <ul aria-labelledby="document-click-metadata" aria-live="polite">
        <For each={clickMetadata()}>
          {(description) => <li>{description}</li>}
        </For>
      </ul>

      {/* A same-origin frame owns its own constructors, so a listener inside it
          only recognizes events the frame's own window built. */}
      <iframe title="Command frame" ref={setFrame} />
      <Show when={frameBody()}>
        {(mount) => (
          <Portal mount={mount()}>
            <Command<"div">
              role="button"
              render={(props) => <div {...props} />}
              onClick={createClickReporter(
                setFrameClickEvents,
                setFrameClickMetadata,
              )}
            >
              Frame command
            </Command>
          </Portal>
        )}
      </Show>
      <h2 id="frame-click-events">Frame click events</h2>
      <ul aria-labelledby="frame-click-events" aria-live="polite">
        <For each={frameClickEvents()}>
          {(description) => <li>{description}</li>}
        </For>
      </ul>
      <h2 id="frame-click-metadata">Frame click metadata</h2>
      <ul aria-labelledby="frame-click-metadata" aria-live="polite">
        <For each={frameClickMetadata()}>
          {(description) => <li>{description}</li>}
        </For>
      </ul>

      <h2>Shadow boundary</h2>
      <div data-shadow-host ref={setShadowHost} />
      <Show when={shadowRoot()}>
        {(mount) => (
          <Portal mount={mount()}>
            <Command<"div">
              role="button"
              render={(props) => <div {...props} />}
            >
              Shadow command
            </Command>
          </Portal>
        )}
      </Show>
      <p role="status">Outer shadow clicks: {outerShadowClicks()}</p>
    </main>
  );
}
