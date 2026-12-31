import * as Ariakit from "@ariakit/solid";
import { Portal, spread } from "@solidjs/web";
import { createSignal, Show } from "solid-js";

function EmbeddedList({ frameDocument }: { frameDocument: Document }) {
  const composite = Ariakit.createCompositeStore({ orientation: "vertical" });

  return (
    <Ariakit.Composite
      store={composite}
      role="toolbar"
      aria-orientation="vertical"
      aria-label="Embedded items"
    >
      {Array.from({ length: 100 }, (_, index) => (
        <Ariakit.CompositeItem
          // Create each button in its owning realm. Solid normally creates
          // portal children in the outer document and adopts them into the
          // frame.
          render={(props) => {
            const button = frameDocument.createElement("button");
            spread(button, [props]);
            return button;
          }}
          style={{
            "box-sizing": "border-box",
            display: "block",
            height: "50px",
            margin: "0",
            width: "100%",
          }}
        >
          Item {index + 1}
        </Ariakit.CompositeItem>
      ))}
    </Ariakit.Composite>
  );
}

export default function Example() {
  const [iframeBody, setIframeBody] = createSignal<HTMLElement | null>(null);

  const setIframe = (frame: HTMLIFrameElement) => {
    // Wait for the frame to join the document. Its own viewport scrolls because
    // the list inside it has no separate overflow container.
    queueMicrotask(() => {
      const body = frame.contentDocument?.body;
      if (!body) return;
      body.style.margin = "0";
      setIframeBody(body);
    });
  };

  return (
    <>
      <Show keyed when={iframeBody()}>
        {(body) => (
          <Portal mount={body}>
            <EmbeddedList frameDocument={body.ownerDocument} />
          </Portal>
        )}
      </Show>
      <iframe
        ref={setIframe}
        title="Embedded list"
        style={{
          border: "1px solid",
          display: "block",
          height: "220px",
          width: "320px",
        }}
      />
    </>
  );
}
