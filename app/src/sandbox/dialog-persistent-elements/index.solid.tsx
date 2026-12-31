import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

const comboboxValues = ["Apple", "Banana", "Grape"];

function ComboboxPersistentElement() {
  const [actions, setActions] = createSignal(0);
  let persistentRef: HTMLButtonElement | undefined;

  return (
    <div class="flex flex-col items-start gap-3">
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Fruit</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover
          modal={false}
          getPersistentElements={() => (persistentRef ? [persistentRef] : [])}
        >
          {comboboxValues.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <button
        ref={(node) => {
          persistentRef = node;
        }}
        onClick={() => setActions((count) => count + 1)}
      >
        Persistent combobox action
      </button>
      <div role="status">Combobox actions: {actions()}</div>
    </div>
  );
}

// Persistent elements must not close this non-modal dialog, even when used
// before it receives focus. See https://github.com/ariakit/ariakit/issues/6344.
export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [asSection, setAsSection] = createSignal(false);
  const [showLateOutside, setShowLateOutside] = createSignal(false);
  const [showShadowDialog, setShowShadowDialog] = createSignal(false);
  const [shadowDialogPortal, setShadowDialogPortal] =
    createSignal<HTMLElement | null>(null);
  let notificationsRef: HTMLDivElement | undefined;
  let persistentFormRef: HTMLFormElement | undefined;
  let shadowPersistentRef: HTMLDivElement | undefined;

  const setShadowHost = (host: HTMLDivElement) => {
    const shadowRoot = host.shadowRoot || host.attachShadow({ mode: "open" });
    let persistentRegion = shadowRoot.querySelector<HTMLDivElement>(
      "[data-persistent-shadow-region]",
    );
    if (!persistentRegion) {
      persistentRegion = host.ownerDocument.createElement("div");
      persistentRegion.dataset.persistentShadowRegion = "";

      const persistentHost = host.ownerDocument.createElement("div");
      persistentHost.dataset.persistentShadowHost = "";
      const persistentRoot = persistentHost.attachShadow({ mode: "open" });

      const persistentInput = host.ownerDocument.createElement("input");
      persistentInput.dataset.persistentShadowField = "";
      persistentInput.setAttribute("aria-label", "Persistent shadow field");
      persistentInput.setAttribute("placeholder", "Persistent shadow field");

      const persistentButton = host.ownerDocument.createElement("button");
      persistentButton.dataset.persistentShadowButton = "";
      persistentButton.textContent = "Persistent shadow button";
      persistentButton.addEventListener("mousedown", (event) => {
        event.preventDefault();
      });

      persistentRoot.append(persistentInput, persistentButton);
      persistentRegion.append(persistentHost);

      const outsideInput = host.ownerDocument.createElement("input");
      outsideInput.dataset.outsideShadowField = "";
      outsideInput.setAttribute("aria-label", "Outside shadow field");
      outsideInput.setAttribute("placeholder", "Outside shadow field");

      const outsideButton = host.ownerDocument.createElement("button");
      outsideButton.dataset.outsideShadowButton = "";
      outsideButton.textContent = "Outside shadow button";
      outsideButton.addEventListener("mousedown", (event) => {
        event.preventDefault();
      });

      const disconnectedInput = host.ownerDocument.createElement("input");
      disconnectedInput.dataset.disconnectedShadowField = "";
      disconnectedInput.setAttribute("aria-label", "Disconnected shadow field");
      disconnectedInput.setAttribute(
        "placeholder",
        "Disconnected shadow field",
      );

      const dialogPortal = host.ownerDocument.createElement("div");
      dialogPortal.dataset.shadowDialogPortal = "";

      shadowRoot.append(
        persistentRegion,
        outsideInput,
        outsideButton,
        disconnectedInput,
        dialogPortal,
      );
    }

    shadowPersistentRef = persistentRegion;

    const dialogPortal = shadowRoot.querySelector<HTMLElement>(
      "[data-shadow-dialog-portal]",
    );
    setShadowDialogPortal(dialogPortal);

    const disconnectedInput = shadowRoot.querySelector<HTMLInputElement>(
      "[data-disconnected-shadow-field]",
    );
    if (!disconnectedInput) return;

    // A template clone can still belong to its inert document in the ref.
    const doc = document;

    const disconnectFocusedElement = (event: FocusEvent) => {
      if (event.composedPath()[0] !== disconnectedInput) return;
      disconnectedInput.remove();
    };

    doc.addEventListener("focusin", disconnectFocusedElement, true);

    return () => {
      doc.removeEventListener("focusin", disconnectFocusedElement, true);
    };
  };

  return (
    <div class="flex flex-col items-start gap-3">
      <Ariakit.Button
        class="rounded bg-blue-600 px-3 py-1 text-white"
        onClick={() => setOpen(true)}
      >
        Open dialog
      </Ariakit.Button>

      <Ariakit.Button onClick={() => setShowShadowDialog(true)}>
        Show shadow dialog
      </Ariakit.Button>

      <Ariakit.Dialog<"section">
        id="dialog"
        render={asSection() ? (props) => <section {...props} /> : undefined}
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        autoFocusOnShow={false}
        getPersistentElements={() => {
          const persistentElements: Element[] = [];
          const notifications = notificationsRef;
          if (notifications) {
            persistentElements.push(notifications);
          }

          const form = persistentFormRef;
          if (form) {
            persistentElements.push(form);
          }

          const shadowPersistent = shadowPersistentRef;
          if (shadowPersistent) {
            persistentElements.push(shadowPersistent);
          }
          return persistentElements;
        }}
        class="flex w-72 flex-col items-start gap-3 rounded-lg border border-gray-300 bg-white p-4 shadow-lg"
      >
        <Ariakit.DialogHeading class="text-lg font-medium">
          Dialog
        </Ariakit.DialogHeading>
        <input
          aria-label="Inside field"
          placeholder="Inside field"
          class="rounded border border-gray-300 px-3 py-1"
        />
        <Ariakit.Button onClick={() => setAsSection(true)}>
          Replace dialog element
        </Ariakit.Button>
        <Ariakit.DialogDismiss class="rounded border border-gray-300 px-3 py-1">
          Close dialog
        </Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      {/* Persistent notifications region, like the dialog-react-toastify
          example. Interacting with it must never close the dialog. */}
      <div
        ref={(node) => {
          notificationsRef = node;
        }}
        role="region"
        aria-label="Notifications"
        class="flex flex-col items-start gap-3 rounded-lg border border-gray-300 p-4"
      >
        <input
          aria-label="Notification field"
          placeholder="Notification field"
          class="rounded border border-gray-300 px-3 py-1"
        />
        <button type="button" class="rounded border border-gray-300 px-3 py-1">
          Dismiss notification
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setShowLateOutside(true)}
        >
          Add late outside field
        </button>
        {/*
         * Replaces the dialog element while focus stays outside the dialog.
         */}
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setAsSection(true)}
        >
          Replace dialog from notifications
        </button>
      </div>

      {/* Descendants of a persistent form stay in the dialog context. */}
      <form
        ref={(node) => {
          persistentFormRef = node;
        }}
      >
        <input
          aria-label="Persistent form field"
          placeholder="Persistent form field"
          class="rounded border border-gray-300 px-3 py-1"
        />
      </form>

      {/* A regular outside element: interacting with it must still close the
          dialog. */}
      <input
        aria-label="Outside field"
        placeholder="Outside field"
        class="rounded border border-gray-300 px-3 py-1"
      />
      {showLateOutside() && (
        <input
          aria-label="Late outside field"
          placeholder="Late outside field"
          class="rounded border border-gray-300 px-3 py-1"
        />
      )}

      <div ref={setShadowHost} data-testid="shadow-host" />

      <ComboboxPersistentElement />

      {shadowDialogPortal() && showShadowDialog() && (
        <Ariakit.Portal portalElement={shadowDialogPortal()}>
          <Ariakit.Dialog
            id="dialog"
            aria-label="Shadow dialog"
            open
            modal={false}
            autoFocusOnShow={false}
            hideOnInteractOutside={false}
          >
            <input
              aria-label="Shadow dialog field"
              placeholder="Shadow dialog field"
            />
          </Ariakit.Dialog>
        </Ariakit.Portal>
      )}
    </div>
  );
}
