import * as Ariakit from "@ariakit/solid";
import { createSignal, Show } from "solid-js";

interface DialogsProps {
  onRenderInShadowRoot?: () => void;
}

function Dialogs({ onRenderInShadowRoot }: DialogsProps) {
  const [orangesOpen, setOrangesOpen] = createSignal(true);
  const [applesOpen, setApplesOpen] = createSignal(true);
  const [orangesEaten, setOrangesEaten] = createSignal(0);
  const [applesEaten, setApplesEaten] = createSignal(0);
  const [treeSnapshotKey, setTreeSnapshotKey] = createSignal(0);

  return (
    <>
      <Ariakit.Dialog
        aria-label="Oranges"
        open={orangesOpen()}
        onClose={() => setOrangesOpen(false)}
        autoFocusOnShow={false}
        unmountOnHide
        unstable_treeSnapshotKey={treeSnapshotKey()}
        backdrop={(props) => <div {...props} data-testid="oranges-backdrop" />}
        class="fixed inset-3 m-auto flex h-fit w-72 flex-col items-start gap-3 rounded-lg border border-gray-300 bg-white p-4 shadow-lg"
      >
        <Ariakit.DialogHeading class="text-lg font-medium">
          Oranges
        </Ariakit.DialogHeading>
        <button
          type="button"
          class="rounded bg-orange-600 px-3 py-1 text-white"
          onClick={() => setOrangesEaten((count) => count + 1)}
        >
          Eat orange
        </button>
        <div role="status" aria-label="Orange count">
          Oranges eaten: {orangesEaten()}
        </div>
        <Ariakit.DialogDismiss class="rounded border border-gray-300 px-3 py-1">
          Close oranges
        </Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Dialog
        aria-label="Apples"
        open={applesOpen()}
        onClose={() => setApplesOpen(false)}
        unmountOnHide
        backdrop={(props) => <div {...props} data-testid="apples-backdrop" />}
        class="fixed inset-3 m-auto flex h-fit w-72 translate-x-6 translate-y-6 flex-col items-start gap-3 rounded-lg border border-gray-300 bg-white p-4 shadow-lg"
      >
        <Ariakit.DialogHeading class="text-lg font-medium">
          Apples
        </Ariakit.DialogHeading>
        <button
          type="button"
          class="rounded bg-red-600 px-3 py-1 text-white"
          onClick={() => {
            setApplesEaten((count) => count + 1);
            setTreeSnapshotKey((key) => key + 1);
          }}
        >
          Eat apple
        </button>
        {onRenderInShadowRoot && (
          <button type="button" onClick={onRenderInShadowRoot}>
            Render dialogs in shadow root
          </button>
        )}
        <div role="status" aria-label="Apple count">
          Apples eaten: {applesEaten()}
        </div>
        <Ariakit.DialogDismiss class="rounded border border-gray-300 px-3 py-1">
          Close apples
        </Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}

function ShadowDialogs() {
  const [portalElement, setPortalElement] = createSignal<HTMLElement | null>(
    null,
  );

  const setHost = (host: HTMLDivElement) => {
    const shadowRoot = host.shadowRoot || host.attachShadow({ mode: "open" });
    const existingPortal = shadowRoot.querySelector<HTMLElement>(
      "[data-dialog-shadow-portal]",
    );
    if (existingPortal) {
      setPortalElement(existingPortal);
      return;
    }

    const portalElement = host.ownerDocument.createElement("div");
    portalElement.dataset.dialogShadowPortal = "";
    shadowRoot.append(portalElement);
    setPortalElement(portalElement);
  };

  return (
    <>
      <div ref={setHost} data-testid="dialog-shadow-host" />
      {portalElement() && (
        <Ariakit.Portal portalElement={portalElement()}>
          <Dialogs />
        </Ariakit.Portal>
      )}
    </>
  );
}

export default function Example() {
  const [renderInShadowRoot, setRenderInShadowRoot] = createSignal(false);

  return (
    <Show
      when={renderInShadowRoot()}
      fallback={
        <Dialogs onRenderInShadowRoot={() => setRenderInShadowRoot(true)} />
      }
    >
      <ShadowDialogs />
    </Show>
  );
}
