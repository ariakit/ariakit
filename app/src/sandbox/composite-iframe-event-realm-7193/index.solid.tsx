import * as Ariakit from "@ariakit/solid";
import { Portal } from "@solidjs/web";
import type { Setter } from "solid-js";
import { createSignal, For, Show } from "solid-js";

const tools = ["Bold", "Italic", "Underline"];

// `instanceof` is realm-bound, so the realm is read from the element the
// listener sits on rather than the ambient window, which is the realm the
// reported bug builds its events in and would hide the difference.
// https://github.com/ariakit/ariakit/issues/7193
function describeEvent(event: Event & { currentTarget: Element }) {
  const ownerWindow = event.currentTarget.ownerDocument.defaultView;
  const realm =
    ownerWindow && event instanceof ownerWindow.Event
      ? "own window"
      : "other window";

  return `${event.constructor.name}, ${realm}`;
}

interface EmbeddedToolbarProps {
  setKeyboardEvents: Setter<string[]>;
  setBlurEvents: Setter<string[]>;
}

function EmbeddedToolbar({
  setKeyboardEvents,
  setBlurEvents,
}: EmbeddedToolbarProps) {
  // Virtual focus keeps DOM focus on the toolbar, so `Ariakit.Composite`
  // forwards the keyboard event to the active item and blurs the previous one
  // itself. Without it neither synthetic event exists and no item listener
  // runs.
  const composite = Ariakit.createCompositeStore({ virtualFocus: true });

  return (
    <Ariakit.Composite store={composite} role="toolbar" aria-label="Formatting">
      {tools.map((tool) => (
        <Ariakit.CompositeItem
          // Read currentTarget before dispatch ends.
          onKeyDown={(event) => {
            const description = describeEvent(event);
            setKeyboardEvents((events) => [...events, description]);
          }}
          onBlur={(event) => {
            const description = describeEvent(event);
            setBlurEvents((events) => [...events, description]);
          }}
        >
          {tool}
        </Ariakit.CompositeItem>
      ))}
    </Ariakit.Composite>
  );
}

export default function Example() {
  const [keyboardEvents, setKeyboardEvents] = createSignal<string[]>([]);
  const [blurEvents, setBlurEvents] = createSignal<string[]>([]);
  const [frameBody, setFrameBody] = createSignal<HTMLElement | null>(null);

  const setFrame = (frame: HTMLIFrameElement) => {
    queueMicrotask(() => setFrameBody(frame.contentDocument?.body ?? null));
  };

  return (
    <main>
      <h1>Embedded formatting toolbar</h1>

      {/* A same-origin frame owns its own constructors, so a listener inside it
          only recognizes events the frame's own window built. */}
      <iframe title="Editor frame" ref={setFrame} />
      <Show keyed when={frameBody()}>
        {(body) => (
          <Portal mount={body}>
            <EmbeddedToolbar
              setKeyboardEvents={setKeyboardEvents}
              setBlurEvents={setBlurEvents}
            />
          </Portal>
        )}
      </Show>

      <h2 id="item-keyboard-events">Item keyboard events</h2>
      <ul aria-labelledby="item-keyboard-events" aria-live="polite">
        <For each={keyboardEvents()}>
          {(description) => <li>{description}</li>}
        </For>
      </ul>

      <h2 id="item-blur-events">Item blur events</h2>
      <ul aria-labelledby="item-blur-events" aria-live="polite">
        <For each={blurEvents()}>{(description) => <li>{description}</li>}</For>
      </ul>
    </main>
  );
}
