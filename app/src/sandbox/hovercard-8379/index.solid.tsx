import * as ak from "@ariakit/solid";
import { link } from "@ariakit/ui/styles/link";
import { popover } from "@ariakit/ui/styles/popover";
import { Portal } from "@solidjs/web";
import type { ComponentProps, JSX } from "@solidjs/web";
import { createSignal, omit, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

const sections = Array.from(
  { length: 12 },
  (_, index) => `Section ${index + 1}`,
);

// A frame document doesn't get the page styles.
const nestedFrameStyle = {
  display: "block",
  width: "100%",
  height: "64px",
  border: "1px solid",
};

// A same-origin frame with content from this Solid tree. The frame loads with
// the page, so it's there before the hovercard first opens. The hovercard
// doesn't unmount when it hides, so the frame doesn't load again either.
function PreviewFrame(
  props: ComponentProps<"iframe"> & { button: string; children?: JSX.Element },
) {
  const [body, setBody] = createSignal<HTMLElement>();

  const syncBody = (element: HTMLIFrameElement) => {
    queueMicrotask(() => setBody(element.contentDocument?.body));
  };

  return (
    <>
      <iframe
        {...omit(props, "button", "children")}
        ref={syncBody}
        onLoad={(event) => syncBody(event.currentTarget)}
      />
      <Show when={body()} keyed>
        {(mount) => {
          // A portal adopts nodes created by the parent document. Create the
          // button in its own frame so it belongs to that window's DOM realm.
          const button = mount.ownerDocument.createElement("button");
          button.type = "button";
          button.tabIndex = 0;
          button.textContent = props.button;

          return (
            <Portal mount={mount}>
              {button}
              {props.children}
            </Portal>
          );
        }}
      </Show>
    </>
  );
}

// A hovercard that previews a page in a frame, with a frame nested in it.
function ButtonPreview() {
  return (
    <ak.HovercardProvider placement="bottom-start">
      <ak.HovercardAnchor href="#button" hoverOnScroll {...styles(link)}>
        Button
      </ak.HovercardAnchor>
      <ak.Hovercard {...styles(popover, { class: "gap-2" })}>
        <ak.HovercardHeading>Button</ak.HovercardHeading>
        <PreviewFrame
          title="Button preview"
          class="h-48 w-80 border"
          button="Preview button"
        >
          <PreviewFrame
            title="Nested preview"
            style={nestedFrameStyle}
            button="Nested button"
          />
          {sections.map((section) => (
            <p>{section}</p>
          ))}
        </PreviewFrame>
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

// A hovercard with a nested hovercard that renders in a portal and holds a
// frame.
function OverlaysPreview() {
  return (
    <ak.HovercardProvider placement="bottom-start">
      <ak.HovercardAnchor href="#overlays" {...styles(link)}>
        Overlays
      </ak.HovercardAnchor>
      <ak.Hovercard {...styles(popover, { class: "gap-2" })}>
        <ak.HovercardHeading>Overlays</ak.HovercardHeading>
        <ak.HovercardProvider placement="right-start">
          <ak.HovercardAnchor href="#dialog" {...styles(link)}>
            Dialog
          </ak.HovercardAnchor>
          <ak.Hovercard portal {...styles(popover, { class: "gap-2" })}>
            <ak.HovercardHeading>Dialog</ak.HovercardHeading>
            <PreviewFrame
              title="Dialog preview"
              class="h-32 w-64 border"
              button="Dialog button"
            />
          </ak.Hovercard>
        </ak.HovercardProvider>
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

// A hovercard with a frame, anchored in a scroll container, and with a nested
// hovercard that renders in a portal and holds a frame.
function DocsPreview() {
  return (
    <ak.HovercardProvider placement="right-start">
      <div
        role="region"
        aria-label="Sidebar"
        class="h-24 w-40 overflow-y-auto border p-2"
      >
        <ak.HovercardAnchor href="#docs" {...styles(link)}>
          Docs
        </ak.HovercardAnchor>
        <div class="h-64" />
      </div>
      <ak.Hovercard {...styles(popover, { class: "gap-2" })}>
        <ak.HovercardHeading>Docs</ak.HovercardHeading>
        <PreviewFrame
          title="Docs preview"
          class="h-32 w-64 border"
          button="Docs button"
        />
        <ak.HovercardProvider placement="right-start">
          <ak.HovercardAnchor href="#guides" {...styles(link)}>
            Guides
          </ak.HovercardAnchor>
          <ak.Hovercard portal {...styles(popover, { class: "gap-2" })}>
            <ak.HovercardHeading>Guides</ak.HovercardHeading>
            <PreviewFrame
              title="Guides preview"
              class="h-32 w-64 border"
              button="Guides button"
            />
          </ak.Hovercard>
        </ak.HovercardProvider>
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

export default function Example() {
  return (
    <div class="flex items-start gap-96">
      <div class="flex flex-col items-start gap-4">
        <PreviewFrame
          title="Outside preview"
          class="h-16 w-80 border"
          button="Outside button"
        />
        <ButtonPreview />
      </div>
      <div class="flex flex-col items-start gap-4">
        <OverlaysPreview />
        <DocsPreview />
      </div>
    </div>
  );
}
