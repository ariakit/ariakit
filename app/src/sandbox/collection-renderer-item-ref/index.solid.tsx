import { Button } from "@ariakit/solid";
import {
  CollectionRenderer,
  useCollectionRenderer,
} from "@ariakit/solid-components/collection/collection-renderer";
import type { CollectionRendererItemProps } from "@ariakit/solid-components/collection/collection-renderer";
import { createInstance } from "@ariakit/solid-utils";
import { button } from "@ariakit/ui/styles/button";
import { frame } from "@ariakit/ui/styles/frame";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, onCleanup, Show, untrack } from "solid-js";
import { styles } from "../styles.solid.ts";

const messages = Array.from({ length: 100 }, (_, index) => ({
  id: `message-${index + 1}`,
  label: `Message ${index + 1}`,
}));

// The rows have this size. With another estimate, measuring them can make more
// rows visible, and the browser can report a ResizeObserver error for these.
const rowSize = 32;

// The button can also focus the third message after it scrolls out of view.
const persistentIndices = [2];

const notifications = Array.from({ length: 60 }, (_, index) => ({
  id: `notification-${index + 1}`,
  label: `Notification ${index + 1}`,
}));

// Each row shares its element with the renderer and the app through an inline
// ref. Remove the element when the row leaves the rendered window.
function Messages() {
  const elements = new Map<string, HTMLElement>();

  return (
    <section class="grid gap-4">
      <h1>Messages</h1>
      <Button
        {...styles(button)}
        onClick={() => elements.get("message-3")?.focus()}
      >
        Go to message 3
      </Button>
      <div
        {...styles(frame, { $border: true, class: "h-50 overflow-y-auto" })}
        role="region"
        aria-label="Message list"
      >
        <CollectionRenderer
          id="messages"
          items={messages}
          estimatedItemSize={rowSize}
          persistentIndices={persistentIndices}
          role="list"
        >
          {(item) => {
            const id = untrack(() => item.id);
            onCleanup(() => elements.delete(id));

            return (
              <div
                id={item.id}
                role="listitem"
                tabindex={-1}
                ref={(element) => {
                  item.ref(element);
                  elements.set(id, element);
                }}
                class="w-full leading-8"
                style={item.style}
              >
                {item.label}
              </div>
            );
          }}
        </CollectionRenderer>
      </div>
    </section>
  );
}

interface NotificationListProps {
  onElementChange: (id: string, element: HTMLElement | null) => void;
}

function NotificationList(props: NotificationListProps) {
  const htmlProps = useCollectionRenderer({
    id: "notifications",
    items: notifications,
    estimatedItemSize: rowSize,
    persistentIndices,
    role: "list",
    children: (item) => {
      const id = untrack(() => item.id);
      onCleanup(() => props.onElementChange(id, null));

      return (
        <div
          id={item.id}
          role="listitem"
          tabindex={-1}
          ref={(element) => {
            item.ref(element);
            props.onElementChange(id, element);
          }}
          class="w-full leading-8"
          style={item.style}
        >
          {item.label}
        </div>
      );
    },
  });

  return createInstance("div", htmlProps);
}

function Notifications() {
  const [open, setOpen] = createSignal(false);
  const elements = new Map<string, HTMLElement | null>();

  return (
    <section class="grid gap-4">
      <h1>Notifications</h1>
      <Button {...styles(button)} onClick={() => setOpen(true)}>
        Show notifications
      </Button>
      <Button
        {...styles(button)}
        onClick={() => elements.get("notification-3")?.focus()}
      >
        Go to notification 3
      </Button>
      {open() && (
        <div
          {...styles(frame, { $border: true, class: "h-50 overflow-y-auto" })}
          role="region"
          aria-label="Notification list"
        >
          <NotificationList
            onElementChange={(id, element) => {
              elements.set(id, element);
            }}
          />
        </div>
      )}
    </section>
  );
}

interface Task {
  id: string;
  label: string;
}

interface TaskRowOptions {
  large: boolean;
  padded: boolean;
}

interface TaskListProps extends TaskRowOptions {
  tasks: Task[];
}

interface TaskRowProps extends TaskRowOptions {
  item: CollectionRendererItemProps<Task>;
  elementRef: JSX.RefCallback<HTMLElement>;
}

function TaskRow(props: TaskRowProps) {
  // Only changing the line height replaces the element. Changing the padding
  // resizes the same element, so the observer must measure it again.
  return (
    <Show keyed when={props.large ? "leading-12" : "leading-8"}>
      {(lineHeight) => (
        <div
          id={props.item.id}
          role="listitem"
          ref={props.elementRef}
          class={`w-full ${lineHeight}${props.padded ? " py-2" : ""}`}
          style={props.item.style}
        >
          <details>
            <summary>{props.item.label}</summary>
            <p>Details</p>
          </details>
        </div>
      )}
    </Show>
  );
}

function TaskList(props: TaskListProps) {
  return (
    <CollectionRenderer
      items={props.tasks}
      estimatedItemSize={rowSize}
      role="list"
    >
      {(item) => (
        <TaskRow
          item={item}
          large={props.large}
          padded={props.padded}
          elementRef={item.ref}
        />
      )}
    </CollectionRenderer>
  );
}

function TaskListWithHook(props: TaskListProps) {
  const htmlProps = useCollectionRenderer({
    get items() {
      return props.tasks;
    },
    estimatedItemSize: rowSize,
    role: "list",
    children: (item) => (
      <TaskRow
        item={item}
        large={props.large}
        padded={props.padded}
        elementRef={(element) => item.ref(element)}
      />
    ),
  });

  return createInstance("div", htmlProps);
}

interface TasksProps {
  title: string;
  List: (props: TaskListProps) => JSX.Element;
}

function Tasks(props: TasksProps) {
  const [open, setOpen] = createSignal(false);
  const [large, setLarge] = createSignal(false);
  const [padded, setPadded] = createSignal(false);
  const [count, setCount] = createSignal(3);

  // The newest task comes first, so each existing task moves down one row.
  const tasks = createMemo(() => {
    return Array.from({ length: count() }, (_, index) => {
      const label = `Task ${count() - index}`;
      return { id: `${props.title}/${label}`, label };
    });
  });

  return (
    <section aria-label={props.title} class="grid gap-4">
      <h1>{props.title}</h1>
      <Button {...styles(button)} onClick={() => setOpen(true)}>
        Show tasks
      </Button>
      <Button
        {...styles(button)}
        onClick={() => setCount((value) => value + 1)}
      >
        Add task
      </Button>
      <Button {...styles(button)} onClick={() => setLarge(true)}>
        Use large rows
      </Button>
      <Button {...styles(button)} onClick={() => setPadded(true)}>
        Add padding
      </Button>
      {open() && (
        <div
          {...styles(frame, { $border: true, class: "h-80 overflow-y-auto" })}
        >
          <props.List tasks={tasks()} large={large()} padded={padded()} />
        </div>
      )}
    </section>
  );
}

export default function Example() {
  return (
    <main class="grid grid-cols-4 items-start gap-8 p-4">
      <Messages />
      <Notifications />
      <Tasks title="Home" List={TaskList} />
      <Tasks title="Work" List={TaskListWithHook} />
    </main>
  );
}
