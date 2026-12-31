import { createMergedRef } from "@ariakit/solid-utils";
import type { WrapInstance } from "@ariakit/solid-utils";
import type { JSX } from "@solidjs/web";
import { createRenderEffect, createSignal, onCleanup } from "solid-js";
import { isCapturedDisclosure } from "../dialog/utils/__captured-disclosures.ts";
import type { SelectStore } from "./select-store.ts";

type ElementKey = "selectElement" | "listElement" | "labelElement";

/** Keep refs synchronized when a hook outlives its rendered element. */
export function useSelectRef<T extends HTMLElement>(
  props: { ref?: JSX.Ref<T>; wrapInstance?: WrapInstance },
  source: () => SelectStore | undefined,
  key: ElementKey,
) {
  const [element, setElement] = createSignal<T | undefined>(undefined, {
    ownedWrite: true,
  });
  const ref = createMergedRef<T>(props, (node) => setElement(() => node));

  createRenderEffect(
    () => ({ store: source(), node: element() }),
    ({ store, node }) => {
      if (!store) return;
      if (!node) return;

      const set =
        key === "selectElement"
          ? store.setSelectElement
          : key === "labelElement"
            ? store.setLabelElement
            : store.setListElement;
      set(node);

      // An initially open dialog can capture the previously focused element
      // before Solid attaches the trigger. The real disclosure takes priority.
      if (key === "selectElement") {
        const { disclosureElement } = store.getState();
        if (disclosureElement && isCapturedDisclosure(disclosureElement)) {
          store.setDisclosureElement(node);
        }
      }

      return () => {
        if (store.getState()[key] === node) {
          set(null);
        }
      };
    },
  );

  const wrapInstance: WrapInstance = (render) => {
    onCleanup(() => setElement(undefined));
    return props.wrapInstance ? props.wrapInstance(render) : render();
  };

  return {
    get ref() {
      return ref();
    },
    wrapInstance,
  };
}
