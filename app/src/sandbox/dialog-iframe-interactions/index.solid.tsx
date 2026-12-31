import * as Ariakit from "@ariakit/solid";
import { Portal, spread } from "@solidjs/web";
import { createSignal, Show } from "solid-js";

function createFrameBody() {
  const [body, setBody] = createSignal<HTMLElement | null>(null);

  const ref = (frame: HTMLIFrameElement) => {
    queueMicrotask(() => {
      setBody(frame.contentDocument?.body ?? null);
    });
  };

  return [body, ref] as const;
}

function EmbeddedCombobox(props: { document: Document }) {
  return (
    <Ariakit.ComboboxProvider>
      <Ariakit.ComboboxLabel>Favorite food</Ariakit.ComboboxLabel>
      <Ariakit.Combobox id="shared-active" />
      <Ariakit.ComboboxPopover
        aria-label="Suggestions"
        render={(attrs) => {
          const list = props.document.createElement("div");
          spread(list, [attrs]);
          return list;
        }}
      >
        <Ariakit.ComboboxItem value="Apple" />
        <Ariakit.ComboboxItem value="Banana" />
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function CrossDocumentPopover({
  portalElement,
}: {
  portalElement: HTMLElement;
}) {
  return (
    <Ariakit.PopoverProvider>
      <Ariakit.PopoverDisclosure>
        Toggle iframe popover
      </Ariakit.PopoverDisclosure>
      <Ariakit.Popover
        aria-label="Iframe popover"
        portal
        portalElement={portalElement}
        render={(props) => {
          // Create the portalled element in the frame's realm.
          const element = portalElement.ownerDocument.createElement("div");
          spread(element, [props]);
          return element;
        }}
      >
        Iframe popover content
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}

function RootPopover() {
  const [containedFrameBody, setContainedFrame] = createFrameBody();

  return (
    <Ariakit.PopoverProvider>
      <Ariakit.PopoverDisclosure>Open root popover</Ariakit.PopoverDisclosure>
      <Ariakit.Popover
        aria-label="Root popover"
        unmountOnHide={false}
        hideOnInteractOutside={(event) => event.type === "click"}
      >
        Root popover content
        <Show when={containedFrameBody()} keyed>
          {(body) => (
            <Portal mount={body}>
              <button type="button">Contained frame target</button>
            </Portal>
          )}
        </Show>
        <iframe ref={setContainedFrame} title="Contained frame" tabindex={-1} />
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}

// The disclosure renders in an iframe and opens a dialog in the page.
function FrameDisclosureDialog() {
  const [frameBody, setFrame] = createFrameBody();
  const dialog = Ariakit.createDialogStore();

  return (
    <>
      <Show when={frameBody()} keyed>
        {(body) => (
          <Portal mount={body}>
            <Ariakit.DialogDisclosure store={dialog}>
              Open page dialog
            </Ariakit.DialogDisclosure>
          </Portal>
        )}
      </Show>
      <iframe ref={setFrame} title="Disclosure frame" tabindex={-1} />
      <Ariakit.Dialog store={dialog} unmountOnHide aria-label="Page dialog">
        Page dialog content
      </Ariakit.Dialog>
    </>
  );
}

function OutsideInput(props: { document: Document }) {
  const input = props.document.createElement("input");
  input.setAttribute("aria-label", "Outside frame target");
  const outside = props.document.createElement("input");
  outside.setAttribute("aria-label", "Outside active descendant target");
  outside.setAttribute("aria-activedescendant", "shared-active");
  outside.setAttribute("aria-controls", "outside-options");
  outside.setAttribute("aria-expanded", "true");
  outside.setAttribute("role", "combobox");

  return (
    <>
      {outside}
      <div id="outside-options" role="listbox">
        <div id="shared-active" role="option">
          Outside option
        </div>
      </div>
      {input}
    </>
  );
}

export default function Example() {
  const [embeddedFrameBody, setEmbeddedFrame] = createFrameBody();
  const [outsideFrameBody, setOutsideFrame] = createFrameBody();

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <Show when={embeddedFrameBody()} keyed>
        {(body) => (
          <>
            <Portal mount={body}>
              <EmbeddedCombobox document={body.ownerDocument} />
            </Portal>
            <CrossDocumentPopover portalElement={body} />
          </>
        )}
      </Show>
      <Show when={outsideFrameBody()} keyed>
        {(body) => (
          <Portal mount={body}>
            <OutsideInput document={body.ownerDocument} />
          </Portal>
        )}
      </Show>
      <iframe
        ref={setEmbeddedFrame}
        title="Embedded combobox"
        style={{ border: "1px solid", height: "160px", width: "320px" }}
      />
      <input aria-label="Parent target" />
      <iframe ref={setOutsideFrame} title="Outside frame" tabindex={-1} />
      <iframe src="/icon.svg" title="Outside SVG frame" tabindex={-1} />
      <RootPopover />
      <FrameDisclosureDialog />
    </div>
  );
}
