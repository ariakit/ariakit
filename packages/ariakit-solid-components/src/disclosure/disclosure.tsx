import { useStoreState } from "@ariakit/solid-store";
import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { isFalsyBooleanCallback } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createRenderEffect,
  createSignal,
  merge,
  omit,
  onCleanup,
} from "solid-js";
import { useButton } from "../button/button.tsx";
import type { ButtonOptions } from "../button/button.tsx";
import {
  disclosureContentIds,
  useDisclosureStoreSource,
} from "./disclosure-context.tsx";
import type { DisclosureStore } from "./disclosure-store.ts";

const TagName = "button";
type TagName = typeof TagName;
type ClickHandler = JSX.EventHandler<HTMLButtonElement, MouseEvent>;

// Composed hooks forward onClick. Only the first disclosure decides whether to
// toggle, including when its toggleOnClick callback declines the click.
const disclosureHandlers = new WeakSet<ClickHandler>();

/** Returns button props that control the associated disclosure content. */
export function useDisclosure<T extends ValidComponent = TagName>(
  props?: DisclosureProps<T>,
): Props<T>;
export function useDisclosure(props: DisclosureProps = {}) {
  const store = useDisclosureStoreSource(props, "Disclosure");
  const [element, setElement] = createSignal<HTMLButtonElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setElement);
  const owner = useStoreState(store, "disclosureElement");
  const open = useStoreState(store, "open");
  const content = useStoreState(store, "contentElement");

  // Release only our own element when changing stores, replacing the button, or
  // unmounting. A sibling may have taken over since this ref was assigned.
  createRenderEffect(
    () => ({ store: store(), node: element() }),
    ({ store, node }) => {
      if (!node) return;
      if (!store.getState().disclosureElement) {
        store.setDisclosureElement(node);
      }

      return () => {
        if (store.getState().disclosureElement === node) {
          store.setDisclosureElement(null);
        }
      };
    },
  );

  // If the active trigger disappears, a remaining trigger takes its place.
  createEffect(
    () => ({ store: store(), node: element(), owner: owner() }),
    ({ store, node, owner }) => {
      if (!node?.isConnected) return;
      if (owner?.isConnected) return;
      if (!store.getState().disclosureElement?.isConnected) {
        store.setDisclosureElement(node);
      }
    },
  );

  const onClick: ClickHandler = (event) => {
    const handler = props.onClick;
    if (typeof handler === "function") {
      handler(event);
    } else if (handler) {
      handler[0](handler[1], event);
    }
    if (event.defaultPrevented) return;
    if (typeof handler === "function" && disclosureHandlers.has(handler))
      return;
    if (isFalsyBooleanCallback(props.toggleOnClick, event)) return;

    const disclosure = store();
    disclosure.setDisclosureElement(event.currentTarget);
    disclosure.toggle();
  };

  disclosureHandlers.add(onClick);

  // Prop hooks can outlive the Role that spreads their result. Solid refs only
  // report attachment, so release the trigger with its rendered scope.
  const wrapInstance: WrapInstance = (render) => {
    if (!isServer) {
      onCleanup(() => setElement(undefined));
    }
    return props.wrapInstance ? props.wrapInstance(render) : render();
  };

  return useButton(
    merge(omit(props, "store", "toggleOnClick"), {
      get "aria-expanded"() {
        return (
          props["aria-expanded"] ??
          (open() && owner() === element() ? "true" : "false")
        );
      },
      get "aria-controls"() {
        if (props["aria-controls"] != null) {
          return props["aria-controls"];
        }

        const node = content();
        if (!node) return undefined;
        return disclosureContentIds.get(node)?.() ?? node.id;
      },
      get ref() {
        return ref();
      },
      onClick,
      wrapInstance,
    }),
  );
}

/** Renders a button that toggles a DisclosureContent element. */
export function Disclosure<T extends ValidComponent = TagName>(
  props: DisclosureProps<T>,
) {
  return createInstance(TagName, useDisclosure(props as DisclosureProps));
}

export interface DisclosureOptions<
  T extends ValidComponent = TagName,
> extends ButtonOptions<T> {
  /** Defaults to the nearest DisclosureProvider's store. */
  store?: DisclosureStore;
  /** Set to false or return false from the callback to suppress toggling. */
  toggleOnClick?: BooleanOrCallback<Parameters<ClickHandler>[0]>;
}

export type DisclosureProps<T extends ValidComponent = TagName> = Props<
  T,
  DisclosureOptions<T>
>;
