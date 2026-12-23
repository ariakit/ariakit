import {
  CollectionRenderer,
  useCollectionRenderer,
} from "@ariakit/react-components/collection/collection-renderer";
import type { CollectionRendererItemProps } from "@ariakit/react-components/collection/collection-renderer";
import { createElement } from "@ariakit/react-utils";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useCallback, useRef, useState } from "react";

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

interface NotificationRowProps extends NotificationListProps {
  item: NotificationItem;
}

function NotificationRow({ item, onElementChange }: NotificationRowProps) {
  const { id, ref: itemRef } = item;
  // TODO: Use an inline ref when this issue is fixed. The renderer updates each
  // time it receives an element, so the ref must not change in each render.
  // https://github.com/ariakit/ariakit/issues/9023
  const ref = useCallback(
    (element: HTMLElement | null) => {
      itemRef(element);
      onElementChange(id, element);
    },
    [id, itemRef, onElementChange],
  );
  return (
    <div
      id={id}
      role="listitem"
      tabIndex={-1}
      ref={ref}
      className="w-full leading-8"
      style={item.style}
    >
      {item.label}
    </div>
  );
}

/**
 * This component calls the hook itself, so it renders again each time that the
 * renderer updates, and the function that renders the rows is also new then.
 */
function NotificationList({ onElementChange }: NotificationListProps) {
  const renderItem = (item: NotificationItem) => (
    <NotificationRow
      key={item.id}
      item={item}
      onElementChange={onElementChange}
    />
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

export default function Example() {
  return (
    <main className="grid grid-cols-2 items-start gap-8 p-4">
      <Messages />
      <Notifications />
    </main>
  );
}
