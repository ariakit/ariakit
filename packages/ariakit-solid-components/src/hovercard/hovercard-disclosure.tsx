import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import {
  addGlobalEventListener,
  contains,
  getWindow,
  invariant,
  isElement,
  isNode,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, createRenderEffect, createSignal, merge } from "solid-js";
import type { DialogDisclosureOptions } from "../dialog/dialog-disclosure.tsx";
import { useDialogDisclosure } from "../dialog/dialog-disclosure.tsx";
import { getVisuallyHiddenStyle } from "../visually-hidden/visually-hidden.tsx";
import { useHovercardProviderContext } from "./hovercard-context.tsx";
import type { HovercardStore } from "./hovercard-store.ts";

const TagName = "button";
type TagName = typeof TagName;

/** Returns props for the hovercard's keyboard disclosure. */
export function useHovercardDisclosure<T extends ValidComponent = TagName>(
  props?: HovercardDisclosureProps<T>,
): Props<T>;
export function useHovercardDisclosure(props: HovercardDisclosureProps = {}) {
  const context = useHovercardProviderContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "HovercardDisclosure must receive a `store` prop or be wrapped in a HovercardProvider component.",
    );

    return store;
  });

  const [visible, setVisible] = createSignal(false, { ownedWrite: true });
  const anchor = useStoreState(store, "anchorElement");

  createRenderEffect(anchor, (anchor) => {
    if (!anchor) return;

    const show = () => {
      if (anchor.hasAttribute("data-focus-visible")) {
        setVisible(true);
      }
    };

    show();
    const observer = new (getWindow(anchor).MutationObserver)(show);
    observer.observe(anchor, { attributeFilter: ["data-focus-visible"] });
    return () => observer.disconnect();
  });

  // Keep the disclosure visible during focus transfers through portal traps.
  createRenderEffect(
    () => visible() && store(),
    (current) => {
      if (!current) return;

      return addGlobalEventListener(
        "focusout",
        (event) => {
          const next = event.relatedTarget;
          if (isNode(next)) {
            const { anchorElement, popoverElement, disclosureElement } =
              current.getState();
            if (anchorElement && contains(anchorElement, next)) return;
            if (popoverElement && contains(popoverElement, next)) return;
            if (disclosureElement && contains(disclosureElement, next)) return;
            if (isElement(next) && next.hasAttribute("data-focus-trap")) return;
          }

          setVisible(false);
        },
        true,
      );
    },
  );

  const onClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (!event.defaultPrevented) {
      store().setAutoFocusOnShow(true);
    }
  };

  const onFocus: JSX.EventHandler<HTMLButtonElement, FocusEvent> = (event) => {
    callEvent(props.onFocus, event);
    if (!event.defaultPrevented) {
      setVisible(true);
    }
  };

  return useDialogDisclosure(
    merge(props, {
      get store() {
        return store();
      },
      get style() {
        return visible() ? props.style : getVisuallyHiddenStyle(props.style);
      },
      get children() {
        return (
          props.children ?? (
            <svg
              display="block"
              fill="none"
              stroke="currentColor"
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width={1.5}
              viewBox="0 0 16 16"
              height="1em"
              width="1em"
            >
              <polyline points="4,6 8,10 12,6" />
            </svg>
          )
        );
      },
      onClick,
      onFocus,
    }),
  );
}

/** Renders a visually hidden button revealed on keyboard focus. */
export function HovercardDisclosure<T extends ValidComponent = TagName>(
  props: HovercardDisclosureProps<T>,
) {
  return createInstance(
    TagName,
    useHovercardDisclosure(props as HovercardDisclosureProps),
  );
}

export interface HovercardDisclosureOptions<
  T extends ValidComponent = TagName,
> extends Omit<DialogDisclosureOptions<T>, "store"> {
  store?: HovercardStore;
}

export type HovercardDisclosureProps<T extends ValidComponent = TagName> =
  Props<T, HovercardDisclosureOptions<T>>;
