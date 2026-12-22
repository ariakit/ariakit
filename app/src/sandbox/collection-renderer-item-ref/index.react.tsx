import { CollectionRenderer } from "@ariakit/react-components/collection/collection-renderer";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useRef } from "react";

const messages = Array.from({ length: 100 }, (_, index) => ({
  id: `message-${index + 1}`,
  label: `Message ${index + 1}`,
}));

// The rows have this size. With another estimate, measuring them can make more
// rows visible, and the browser can report a ResizeObserver error for these.
const rowSize = 32;

// The button can also focus the third message after it scrolls out of view.
const persistentIndices = [2];

/**
 * The renderer measures the rows, and each row also shares its element with the
 * app through an inline ref, which is a new function in each render.
 */
export default function Example() {
  const elementsRef = useRef(new Map<string, HTMLElement>());

  const focusMessage = (id: string) => {
    elementsRef.current.get(id)?.focus();
  };

  return (
    <main className="grid gap-4 p-4">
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
    </main>
  );
}
