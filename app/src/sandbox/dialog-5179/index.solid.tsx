import * as Ariakit from "@ariakit/solid";
import { Portal, render, spread } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import {
  createSignal,
  createUniqueId,
  createContext,
  useContext,
  onSettled,
  Show,
} from "solid-js";

// Solid normally clones templates in the outer document. Create the frame's
// controls and popups in their own document so they use its constructors.
const FrameDocument = createContext<Document | null>(null);

function createFrameTag<T extends "div" | "input" | "button">(
  tag: T,
  fallback: (props: JSX.IntrinsicElements[T]) => JSX.Element,
) {
  return (props: JSX.IntrinsicElements[T]) => {
    const doc = useContext(FrameDocument);
    if (!doc) {
      return fallback(props);
    }

    const element = doc.createElement(tag);
    spread(element, [props]);
    return element;
  };
}

const Div = createFrameTag("div", (props) => <div {...props} />);
const Input = createFrameTag("input", (props) => <input {...props} />);
const Button = createFrameTag("button", (props) => <button {...props} />);

function captureKeyDown(
  element: HTMLElement,
  handler: (event: KeyboardEvent) => void,
) {
  element.addEventListener("keydown", handler, true);
  return () => element.removeEventListener("keydown", handler, true);
}

interface AutocompleteProps {
  capture?: boolean;
  preventDefault?: boolean;
}

function Autocomplete({ capture, preventDefault }: AutocompleteProps) {
  const [open, setOpen] = createSignal(true);
  const inputId = createUniqueId();
  const listboxId = createUniqueId();

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if (!open()) return;

    if (preventDefault) {
      event.preventDefault();
    } else {
      event.stopPropagation();
    }

    setOpen(false);
  };

  return (
    <div>
      <label for={inputId}>Search</label>
      <Input
        id={inputId}
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={open() ? "true" : "false"}
        aria-autocomplete="list"
        onKeyDown={capture ? undefined : onKeyDown}
        ref={(element) =>
          capture ? captureKeyDown(element, onKeyDown) : undefined
        }
      />
      {open() && (
        <Div id={listboxId} role="listbox" aria-label="Suggestions">
          <div role="option" aria-selected="false">
            Ariakit
          </div>
        </Div>
      )}
    </div>
  );
}

interface DialogExampleProps {
  capture?: boolean;
  modal?: boolean;
  name?: string;
  portal?: boolean;
  portalChild?: "ariakit" | "solid";
  preventDefault?: boolean;
  stopDialogOnEscape?: boolean;
  stopDialogOnEscapeCapture?: boolean;
  stopOnEscape?: boolean;
  stopOnEscapeCapture?: boolean;
}

function DialogExample({
  capture,
  modal,
  name = "Dialog",
  portal,
  portalChild,
  preventDefault,
  stopDialogOnEscape,
  stopDialogOnEscapeCapture,
  stopOnEscape,
  stopOnEscapeCapture,
}: DialogExampleProps) {
  const [open, setOpen] = createSignal(false);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
  };

  const Content = () => (
    <Autocomplete capture={capture} preventDefault={preventDefault} />
  );

  const dialog = (
    <Ariakit.DialogProvider open={open()} setOpen={setOpen}>
      <Ariakit.DialogDisclosure render={Button}>
        Open {name.toLowerCase()}
      </Ariakit.DialogDisclosure>
      <Ariakit.Dialog
        render={Div}
        modal={modal}
        portal={portal}
        hideOnInteractOutside={portalChild ? false : undefined}
        onKeyDown={stopDialogOnEscape ? onKeyDown : undefined}
        ref={(element) =>
          stopDialogOnEscapeCapture
            ? captureKeyDown(element, onKeyDown)
            : undefined
        }
      >
        <Ariakit.DialogHeading>{name}</Ariakit.DialogHeading>
        {!open() && portalChild ? null : portalChild === "ariakit" ? (
          <Ariakit.Portal>
            <Content />
          </Ariakit.Portal>
        ) : portalChild === "solid" ? (
          <Portal>
            <Content />
          </Portal>
        ) : (
          <Content />
        )}
      </Ariakit.Dialog>
    </Ariakit.DialogProvider>
  );
  if (!stopOnEscape && !stopOnEscapeCapture) {
    return dialog;
  }

  return (
    <div
      onKeyDown={stopOnEscape ? onKeyDown : undefined}
      ref={(element) =>
        stopOnEscapeCapture ? captureKeyDown(element, onKeyDown) : undefined
      }
    >
      {dialog}
    </div>
  );
}

interface ThirdPartyDialogExampleProps {
  capture?: boolean;
}

function ThirdPartyDialogExample({ capture }: ThirdPartyDialogExampleProps) {
  const [open, setOpen] = createSignal(false);
  const name = capture ? "Capture third-party dialog" : "Third-party dialog";
  const nestedName = capture
    ? "Shielded Ariakit dialog"
    : "Nested Ariakit dialog";

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    setOpen(false);
  };

  return (
    <Show
      when={open()}
      fallback={
        <button onClick={() => setOpen(true)}>Open {name.toLowerCase()}</button>
      }
    >
      <div
        role="dialog"
        aria-label={name}
        onKeyDown={capture ? undefined : onKeyDown}
        ref={(element) =>
          capture ? captureKeyDown(element, onKeyDown) : undefined
        }
      >
        <Ariakit.DialogProvider>
          <Ariakit.DialogDisclosure render={Button}>
            Open {nestedName.toLowerCase()}
          </Ariakit.DialogDisclosure>
          <Ariakit.Dialog
            modal={false}
            hideOnEscape={
              capture
                ? (event) => {
                    event.stopPropagation();
                    return true;
                  }
                : undefined
            }
          >
            <Ariakit.DialogHeading>{nestedName}</Ariakit.DialogHeading>
            <button>Inside {nestedName.toLowerCase()}</button>
          </Ariakit.Dialog>
        </Ariakit.DialogProvider>
      </div>
    </Show>
  );
}

interface HideOnEscapeExampleProps {
  accept?: boolean;
  name: string;
  portalChild?: boolean;
  preventDefault?: boolean;
  stop?: boolean;
}

function HideOnEscapeExample({
  accept,
  name,
  portalChild,
  preventDefault,
  stop,
}: HideOnEscapeExampleProps) {
  const [calls, setCalls] = createSignal(0);
  const content = <Button>Callback calls: {calls()}</Button>;

  return (
    <Ariakit.DialogProvider>
      <Ariakit.DialogDisclosure render={Button}>
        Open {name.toLowerCase()}
      </Ariakit.DialogDisclosure>
      <Ariakit.Dialog
        render={Div}
        modal={false}
        hideOnInteractOutside={portalChild ? false : undefined}
        hideOnEscape={(event) => {
          setCalls((calls) => calls + 1);
          if (preventDefault) {
            event.preventDefault();
          }
          if (stop) {
            event.stopPropagation();
          }

          return accept ?? !!stop;
        }}
      >
        <Ariakit.DialogHeading>{name}</Ariakit.DialogHeading>
        {portalChild ? <Portal>{content}</Portal> : content}
      </Ariakit.Dialog>
    </Ariakit.DialogProvider>
  );
}

export function DocumentRootDocument() {
  return (
    <>
      <DialogExample name="Document root dialog" portal={false} />
      <DialogExample
        capture
        name="Document root capture dialog"
        portal={false}
      />
      <DialogExample
        name="Document root prevented dialog"
        portal={false}
        preventDefault
      />
      <DialogExample
        name="Document root own bubble dialog"
        portal={false}
        stopDialogOnEscape
      />
      <DialogExample
        name="Document root own capture dialog"
        portal={false}
        stopDialogOnEscapeCapture
      />
      <DialogExample
        modal={false}
        name="Document root global dialog"
        portal={false}
      />
      <DialogExample
        modal={false}
        name="Document root outside dialog"
        portal={false}
        stopOnEscapeCapture
      />
      <HideOnEscapeExample name="Document root callback dialog" stop />
    </>
  );
}

interface DocumentRootExampleProps {
  stopPropagation?: "bubble" | "capture";
}

function DocumentRootExample({ stopPropagation }: DocumentRootExampleProps) {
  let iframe: HTMLIFrameElement | undefined;

  onSettled(() => {
    const document = iframe?.contentDocument;
    if (!document) return;

    const capture = stopPropagation === "capture";

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
    };

    // Install the earlier listener on Solid's delegation root before render.
    const root = document.body;
    if (stopPropagation) {
      root.addEventListener("keydown", onKeyDown, capture);
    }

    let dispose: (() => void) | undefined;

    queueMicrotask(() => {
      if (iframe?.isConnected) {
        dispose = render(
          () => (
            <FrameDocument value={document}>
              <DocumentRootDocument />
            </FrameDocument>
          ),
          root,
        );
      }
    });

    return () => {
      dispose?.();
      root.removeEventListener("keydown", onKeyDown, capture);
    };
  });

  const title = stopPropagation
    ? `Pre-stopped ${stopPropagation} document root example`
    : "Document root example";

  return (
    <iframe
      ref={(node) => {
        iframe = node;
      }}
      title={title}
    />
  );
}

export default function Example() {
  const [documentRoot, setDocumentRoot] = createSignal<
    "bubble" | "capture" | "default" | null
  >(null);

  return (
    <>
      <DialogExample />
      <DialogExample name="Outer ancestor dialog" portal={false} stopOnEscape />
      <DialogExample
        name="Outer capture dialog"
        portal={false}
        stopOnEscapeCapture
      />
      {/* The page outside a modal dialog is inert, so only a non-modal dialog
      lets its disclosure keep focus and receive Escape while it's open. */}
      <DialogExample
        modal={false}
        name="Outer capture outside dialog"
        portal={false}
        stopOnEscapeCapture
      />
      <DialogExample name="Own bubble dialog" stopDialogOnEscape />
      <DialogExample name="Own capture dialog" stopDialogOnEscapeCapture />
      <DialogExample modal={false} name="Outside dialog" />
      <DialogExample
        modal={false}
        name="Ariakit Portal child dialog"
        portal={false}
        portalChild="ariakit"
      />
      <DialogExample
        modal={false}
        name="Framework portal child dialog"
        portal={false}
        portalChild="solid"
      />
      <ThirdPartyDialogExample />
      <ThirdPartyDialogExample capture />
      <HideOnEscapeExample name="Rejected callback dialog" />
      <HideOnEscapeExample accept name="Accepted callback dialog" />
      <HideOnEscapeExample
        accept
        name="Prevented callback dialog"
        preventDefault
      />
      <HideOnEscapeExample
        name="Framework portal callback dialog"
        portalChild
        stop
      />
      <button onClick={() => setDocumentRoot("default")}>
        Show document root example
      </button>
      <button onClick={() => setDocumentRoot("capture")}>
        Show pre-stopped capture document root example
      </button>
      <button onClick={() => setDocumentRoot("bubble")}>
        Show pre-stopped bubble document root example
      </button>
      <Show when={documentRoot()} keyed>
        {(phase) => (
          <DocumentRootExample
            stopPropagation={phase === "default" ? undefined : phase}
          />
        )}
      </Show>
    </>
  );
}
