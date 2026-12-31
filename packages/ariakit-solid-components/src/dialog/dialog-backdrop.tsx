import { createInstance } from "@ariakit/solid-utils";
import { getWindow } from "@ariakit/utils";
import { createRenderEffect, createSignal } from "solid-js";
import { useDisclosureContent } from "../disclosure/disclosure-content.tsx";
import { createDisclosureStore } from "../disclosure/disclosure-store.ts";
import type { DialogStore } from "./dialog-store.ts";
import type { DialogProps } from "./dialog.tsx";
import { markAncestor } from "./utils/mark-tree-outside.ts";

interface DialogBackdropProps extends Pick<
  DialogProps,
  "backdrop" | "alwaysVisible" | "hidden"
> {
  store: DialogStore;
  dialogId: string;
  dialog: HTMLElement | null;
  onElementChange: (node: HTMLDivElement) => () => void;
}

/**
 * A separate disclosure panel keeps the backdrop and dialog transitions in
 * sync.
 */
export function DialogBackdrop(props: DialogBackdropProps) {
  const store = createDisclosureStore({ disclosure: props.store });
  const [element, setElement] = createSignal<HTMLDivElement | null>(null, {
    ownedWrite: true,
  });

  createRenderEffect(
    () => ({ dialog: props.dialog, node: element(), id: props.dialogId }),
    ({ dialog, node, id }) => {
      if (!node) return;
      if (dialog) {
        node.style.setProperty(
          "z-index",
          getWindow(dialog).getComputedStyle(dialog).zIndex,
        );
      }

      return markAncestor(node, id);
    },
  );

  createRenderEffect(element, (node) =>
    node ? props.onElementChange(node) : undefined,
  );

  const htmlProps = useDisclosureContent({
    store,
    role: "presentation",
    get render() {
      const render = props.backdrop;
      return typeof render === "function" ? render : undefined;
    },
    ref: setElement,
    get "data-backdrop"() {
      return props.dialogId;
    },
    get alwaysVisible() {
      return props.alwaysVisible;
    },
    get hidden() {
      return props.hidden;
    },
    style: { position: "fixed", top: 0, right: 0, bottom: 0, left: 0 },
  });

  return createInstance("div", htmlProps);
}
