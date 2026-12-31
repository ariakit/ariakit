import * as Ariakit from "@ariakit/solid";
import { createSignal, For } from "solid-js";

function getEventDescription(event: Event & { currentTarget: Element }) {
  const target = event.target instanceof Element ? event.target.id : "";
  const relatedTarget =
    "relatedTarget" in event && event.relatedTarget instanceof Element
      ? event.relatedTarget.id
      : "";

  return [
    `event: ${event.type}`,
    `currentTarget: ${event.currentTarget.id}`,
    `target: ${target}`,
    relatedTarget ? `relatedTarget: ${relatedTarget}` : undefined,
  ]
    .filter(Boolean)
    .join(" | ");
}

function CancellableList() {
  const [events, setEvents] = createSignal<string[]>([]);

  const record = (phase: string) => {
    setEvents((previous) => [...previous, phase]);
  };

  return (
    <Ariakit.CompositeProvider virtualFocus>
      <Ariakit.Composite
        role="listbox"
        aria-label="Actions"
        id="actions"
        onKeyDownCapture={(event) => {
          record(`capture ${event.target.id}`);
          if (event.key === "End") {
            event.preventDefault();
          }
        }}
        onKeyDown={(event) => record(`bubble ${event.target.id}`)}
      >
        <Ariakit.CompositeItem
          role="option"
          id="copy"
          onKeyDown={(event) => {
            record("item");
            event.preventDefault();
          }}
        >
          Copy
        </Ariakit.CompositeItem>
        <Ariakit.CompositeItem
          role="option"
          id="paste"
          onFocus={(event) => event.preventDefault()}
        >
          Paste
        </Ariakit.CompositeItem>
      </Ariakit.Composite>
      <output aria-label="Key events">{events().join(", ")}</output>
    </Ariakit.CompositeProvider>
  );
}

export default function Example() {
  const [events, setEvents] = createSignal<string[]>([]);

  const onEvent = (event: Event & { currentTarget: Element }) => {
    const description = getEventDescription(event);
    setEvents((currentEvents) => [...currentEvents, description]);
  };

  const eventProps = {
    onFocus: onEvent,
    onBlur: onEvent,
    onKeyDown: onEvent,
    onKeyUp: onEvent,
  };

  return (
    <main>
      <h1>Composite virtual focus events</h1>
      <Ariakit.CompositeProvider virtualFocus>
        <Ariakit.Composite id="toolbar" role="toolbar" {...eventProps}>
          <Ariakit.CompositeItem id="item-1" {...eventProps}>
            item-1
          </Ariakit.CompositeItem>
          <Ariakit.CompositeItem id="item-2" {...eventProps}>
            item-2
          </Ariakit.CompositeItem>
          <Ariakit.CompositeItem id="item-3" {...eventProps}>
            item-3
          </Ariakit.CompositeItem>
        </Ariakit.Composite>
      </Ariakit.CompositeProvider>
      <button type="button">External button</button>
      <ol aria-label="Event log">
        <For each={events()}>{(event) => <li>{event}</li>}</For>
      </ol>
      <CancellableList />
    </main>
  );
}
