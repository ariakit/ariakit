import * as Ariakit from "@ariakit/solid";
import { Portal, spread } from "@solidjs/web";
import { Show, createSignal } from "solid-js";

function FormattingToolbar(props: { frameDocument?: Document }) {
  // A portal adopts outer-document elements. Create controls in the frame's own
  // realm so its DOM constructors and focus checks apply.
  const frame = props.frameDocument;

  const inFrame = (tag: "button" | "input") => {
    if (!frame) return;

    return (props: object) => {
      const node = frame.createElement(tag);
      spread(node, [props]);
      return node;
    };
  };

  const renderButton = inFrame("button");
  const renderInput = inFrame("input");

  return (
    <Ariakit.Toolbar
      aria-label="Formatting"
      style={{ display: "flex", gap: "8px" }}
    >
      <Ariakit.ToolbarItem render={renderButton}>Bold</Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem<"input">
        aria-label="Find"
        render={(inputProps) =>
          renderInput ? (
            renderInput(inputProps)
          ) : (
            <input {...inputProps} type="text" />
          )
        }
      />
      <Ariakit.ToolbarItem render={renderButton}>Italic</Ariakit.ToolbarItem>
    </Ariakit.Toolbar>
  );
}

export default function Example() {
  const [iframeBody, setIframeBody] = createSignal<HTMLElement | null>(null);

  const setIframe = (frame: HTMLIFrameElement) => {
    queueMicrotask(() => setIframeBody(frame.contentDocument?.body ?? null));
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <FormattingToolbar />
      <Show keyed when={iframeBody()}>
        {(body) => (
          <Portal mount={body}>
            <FormattingToolbar frameDocument={body.ownerDocument} />
          </Portal>
        )}
      </Show>
      <iframe
        ref={setIframe}
        title="Embedded editor"
        style={{
          border: "1px solid",
          display: "block",
          height: "80px",
          width: "360px",
        }}
      />
    </div>
  );
}
