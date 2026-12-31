import * as Ariakit from "@ariakit/solid";
import { Portal, spread } from "@solidjs/web";
import { Show, createSignal } from "solid-js";

function RadioForm(props: { frameDocument?: Document }) {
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
    <form>
      <Ariakit.RadioProvider>
        <Ariakit.RadioGroup aria-label="Options">
          <label>
            <Ariakit.Radio render={renderInput} value="one" />
            Option 1
          </label>
          <label>
            <Ariakit.Radio render={renderInput} value="two" />
            Option 2
          </label>
          <label>
            <Ariakit.Radio render={renderInput} value="three" />
            Option 3
          </label>
        </Ariakit.RadioGroup>
      </Ariakit.RadioProvider>
      <Ariakit.Role.button render={renderButton} type="button">
        After
      </Ariakit.Role.button>
    </form>
  );
}

export default function Example() {
  const [iframeBody, setIframeBody] = createSignal<HTMLElement | null>(null);

  const setIframe = (frame: HTMLIFrameElement) => {
    queueMicrotask(() => setIframeBody(frame.contentDocument?.body ?? null));
  };

  return (
    <>
      <RadioForm />
      <Show keyed when={iframeBody()}>
        {(body) => (
          <Portal mount={body}>
            <RadioForm frameDocument={body.ownerDocument} />
          </Portal>
        )}
      </Show>
      <iframe
        ref={setIframe}
        title="Embedded options"
        style={{
          border: "1px solid",
          display: "block",
          height: "80px",
          width: "320px",
        }}
      />
    </>
  );
}
