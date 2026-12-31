import * as Ariakit from "@ariakit/solid";
import { createSignal, For } from "solid-js";

function getEventDescription(event: Event & { currentTarget: Element }) {
  // Native mouseenter targets the boundary itself. Record the element under the
  // pointer so the toolbar and item describe the same entry.
  const element =
    event instanceof MouseEvent && event.type === "mouseenter"
      ? event.currentTarget.ownerDocument.elementFromPoint(
          event.clientX,
          event.clientY,
        )
      : event.target;
  const target = element instanceof Element ? element.id : "";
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

export default function Example() {
  const [events, setEvents] = createSignal<string[]>([]);

  const onEvent = (event: Event & { currentTarget: Element }) => {
    const description = getEventDescription(event);
    setEvents((currentEvents) => [...currentEvents, description]);
  };

  const eventProps = {
    onMouseEnter: onEvent,
    onFocus: onEvent,
    onBlur: onEvent,
    onKeyDown: onEvent,
    onKeyUp: onEvent,
  };

  return (
    <main>
      <h1>Composite hover virtual focus events</h1>
      <Ariakit.CompositeProvider virtualFocus>
        <Ariakit.Composite id="toolbar" role="toolbar" {...eventProps}>
          <Ariakit.CompositeHover<typeof Ariakit.CompositeItem<"button">>
            id="item-1"
            render={(props) => <Ariakit.CompositeItem {...props} />}
            {...eventProps}
          >
            item-1
          </Ariakit.CompositeHover>
          <Ariakit.CompositeHover<typeof Ariakit.CompositeItem<"button">>
            id="item-2"
            render={(props) => <Ariakit.CompositeItem {...props} />}
            {...eventProps}
          >
            item-2
          </Ariakit.CompositeHover>
          <Ariakit.CompositeHover<typeof Ariakit.CompositeItem<"button">>
            id="item-3"
            render={(props) => <Ariakit.CompositeItem {...props} />}
            {...eventProps}
          >
            item-3
          </Ariakit.CompositeHover>
        </Ariakit.Composite>
      </Ariakit.CompositeProvider>
      <button type="button">External button</button>
      <ol aria-label="Event log">
        <For each={events()}>{(event) => <li>{event}</li>}</For>
      </ol>
    </main>
  );
}
