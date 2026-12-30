import {
  CollectionRenderer,
  useCollectionRenderer,
} from "@ariakit/react-components/collection/collection-renderer";
import type { CollectionRendererItemProps } from "@ariakit/react-components/collection/collection-renderer";
import { createElement } from "@ariakit/react-utils";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useCallback, useMemo, useRef, useState } from "react";
import type { ComponentType, RefCallback } from "react";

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

/**
 * The renderer measures the rows, and each row also shares its element with the
 * app through an inline ref, which is a new function in each render.
 */
function Messages() {
  const elementsRef = useRef(new Map<string, HTMLElement>());

  const focusMessage = (id: string) => {
    elementsRef.current.get(id)?.focus();
  };

  return (
    <section className="grid gap-4">
      <h1>Messages</h1>
      <Button onClick={() => focusMessage("message-3")}>Go to message 3</Button>
      <Frame
        $border
        role="region"
        aria-label="Message list"
        className="h-50 overflow-y-auto"
      >
        <CollectionRenderer
          id="messages"
          items={messages}
          estimatedItemSize={rowSize}
          persistentIndices={persistentIndices}
          role="list"
        >
          {(item) => (
            <div
              key={item.id}
              id={item.id}
              role="listitem"
              tabIndex={-1}
              ref={(element) => {
                item.ref(element);
                if (element) {
                  elementsRef.current.set(item.id, element);
                } else {
                  elementsRef.current.delete(item.id);
                }
              }}
              className="w-full leading-8"
              style={item.style}
            >
              {item.label}
            </div>
          )}
        </CollectionRenderer>
      </Frame>
    </section>
  );
}

type NotificationItem = CollectionRendererItemProps<
  (typeof notifications)[number]
>;

interface NotificationListProps {
  onElementChange: (id: string, element: HTMLElement | null) => void;
}

/**
 * This component calls the hook itself, so it renders again each time that the
 * renderer updates, and the function that renders the rows is also new then.
 */
function NotificationList({ onElementChange }: NotificationListProps) {
  const renderItem = (item: NotificationItem) => (
    <div
      key={item.id}
      id={item.id}
      role="listitem"
      tabIndex={-1}
      ref={(element) => {
        item.ref(element);
        onElementChange(item.id, element);
      }}
      className="w-full leading-8"
      style={item.style}
    >
      {item.label}
    </div>
  );
  const htmlProps = useCollectionRenderer({
    id: "notifications",
    items: notifications,
    estimatedItemSize: rowSize,
    persistentIndices,
    role: "list",
    children: renderItem,
  });
  return createElement("div", htmlProps);
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const elementsRef = useRef(new Map<string, HTMLElement | null>());

  const focusNotification = (id: string) => {
    elementsRef.current.get(id)?.focus();
  };

  return (
    <section className="grid gap-4">
      <h1>Notifications</h1>
      <Button onClick={() => setOpen(true)}>Show notifications</Button>
      <Button onClick={() => focusNotification("notification-3")}>
        Go to notification 3
      </Button>
      {open && (
        <Frame
          $border
          role="region"
          aria-label="Notification list"
          className="h-50 overflow-y-auto"
        >
          <NotificationList
            onElementChange={(id, element) => {
              elementsRef.current.set(id, element);
            }}
          />
        </Frame>
      )}
    </section>
  );
}

interface Task {
  id: string;
  label: string;
}

type TaskItem = CollectionRendererItemProps<Task>;

interface TaskRowOptions {
  large: boolean;
  padded: boolean;
}

interface TaskListProps extends TaskRowOptions {
  tasks: Task[];
}

interface TaskRowProps extends TaskRowOptions {
  item: TaskItem;
  elementRef: RefCallback<HTMLElement>;
}

const taskElements = new Map<string, HTMLElement | null>();

function TaskRow({ item, large, padded, elementRef }: TaskRowProps) {
  const className = `w-full ${large ? "leading-12" : "leading-8"}`;
  return (
    <div
      // A row that becomes large gets a new element with the same id.
      key={large ? "large" : "small"}
      id={item.id}
      role="listitem"
      ref={elementRef}
      className={padded ? `${className} py-2` : className}
      style={item.style}
    >
      <details>
        <summary>{item.label}</summary>
        <p>Details</p>
      </details>
    </div>
  );
}

function TaskRowWithMemoizedRef(props: Omit<TaskRowProps, "elementRef">) {
  const { id, ref: itemRef } = props.item;
  const elementRef = useCallback(
    (element: HTMLElement | null) => {
      itemRef(element);
      taskElements.set(id, element);
    },
    [id, itemRef],
  );
  return <TaskRow {...props} elementRef={elementRef} />;
}

// Both task lists use the index of a task as its key. When a new task moves the
// others down, each element gets the id that the element before it had.

function TaskList({ tasks, ...options }: TaskListProps) {
  return (
    <CollectionRenderer items={tasks} estimatedItemSize={rowSize} role="list">
      {(item) => (
        <TaskRowWithMemoizedRef key={item.index} item={item} {...options} />
      )}
    </CollectionRenderer>
  );
}

function TaskListWithHook({ tasks, ...options }: TaskListProps) {
  const renderItem = (item: TaskItem) => (
    <TaskRow
      key={item.index}
      item={item}
      {...options}
      elementRef={(element) => {
        item.ref(element);
        taskElements.set(item.id, element);
      }}
    />
  );
  const htmlProps = useCollectionRenderer({
    items: tasks,
    estimatedItemSize: rowSize,
    role: "list",
    children: renderItem,
  });
  return createElement("div", htmlProps);
}

interface TasksProps {
  title: string;
  List: ComponentType<TaskListProps>;
}

function Tasks({ title, List }: TasksProps) {
  const [open, setOpen] = useState(false);
  const [large, setLarge] = useState(false);
  const [padded, setPadded] = useState(false);
  const [count, setCount] = useState(3);

  // The newest task comes first.
  const tasks = useMemo(() => {
    return Array.from({ length: count }, (_, index) => {
      const label = `Task ${count - index}`;
      return { id: `${title}/${label}`, label };
    });
  }, [count, title]);

  return (
    <section aria-label={title} className="grid gap-4">
      <h1>{title}</h1>
      <Button onClick={() => setOpen(true)}>Show tasks</Button>
      <Button onClick={() => setCount(count + 1)}>Add task</Button>
      <Button onClick={() => setLarge(true)}>Use large rows</Button>
      <Button onClick={() => setPadded(true)}>Add padding</Button>
      {open && (
        <Frame $border className="h-80 overflow-y-auto">
          <List tasks={tasks} large={large} padded={padded} />
        </Frame>
      )}
    </section>
  );
}

export default function Example() {
  return (
    <main className="grid grid-cols-4 items-start gap-8 p-4">
      <Messages />
      <Notifications />
      <Tasks title="Home" List={TaskList} />
      <Tasks title="Work" List={TaskListWithHook} />
    </main>
  );
}
