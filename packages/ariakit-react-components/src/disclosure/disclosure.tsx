import { useStoreStateObject } from "@ariakit/react-store";
import {
  useBooleanEvent,
  useEvent,
  useMergeRefs,
  useMetadataProps,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Props } from "@ariakit/react-utils";
import { invariant } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { ElementType, MouseEvent } from "react";
import { useCallback, useEffect, useRef } from "react";
import type { ButtonOptions } from "../button/button.tsx";
import { useButton } from "../button/button.tsx";
import { withDefaultButtonType } from "../button/utils.ts";
import { useDisclosureProviderContext } from "./disclosure-context.tsx";
import type { DisclosureStore } from "./disclosure-store.ts";

const TagName = "button" satisfies ElementType;
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

const symbol = Symbol("disclosure");

// The element whose ref last cleared each store's disclosure element. It's
// forgotten when a Disclosure assigns the store again, not at the end of a
// task, because a view transition can delay the phase that reattaches refs.
const releasedElements = new WeakMap<DisclosureStore, HTMLElement>();

/**
 * Returns props to create a `Disclosure` component.
 * @see https://ariakit.com/components/disclosure
 * @example
 * ```jsx
 * const store = useDisclosureStore();
 * const props = useDisclosure({ store });
 * <Role {...props}>Disclosure</Role>
 * <DisclosureContent store={store}>Content</DisclosureContent>
 * ```
 */
export const useDisclosure = createHook<TagName, DisclosureOptions>(
  function useDisclosure({ store, toggleOnClick = true, ...props }) {
    const context = useDisclosureProviderContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Disclosure must receive a `store` prop or be wrapped in a DisclosureProvider component.",
    );

    const ref = useRef<HTMLType>(null);
    const { disclosureElement, open, expanded, contentId } =
      useStoreStateObject(
        store,
        ["disclosureElement", "open", "contentElement"],
        {
          disclosureElement: "disclosureElement",
          open: "open",
          // Several Disclosure components can share the store, and only the
          // current one is expanded. React assigns the ref before it checks the
          // selected state again, so a mounted element always gets the right
          // value.
          expanded: (state) =>
            state.open &&
            !!ref.current &&
            state.disclosureElement === ref.current,
          // Select the id and not the element, because a portal replaces its
          // placeholder with an element that has the same id.
          contentId: (state) => state.contentElement?.id,
        },
      );

    // A changing consumer ref can detach and reattach the same node, so restore
    // missing ownership synchronously. Another Disclosure may have taken over
    // the store, so only clear the state if this element still owns it.
    const setDisclosureElement = useCallback(
      (element: HTMLType | null) => {
        const previousElement = ref.current;
        ref.current = element;
        if (element) {
          const disclosureElement = store?.getState().disclosureElement;
          if (disclosureElement?.isConnected) return;
          // React detaches all changed refs before it reattaches any, so a
          // sibling can get here before the owner that just released the store.
          // A released element that is still connected usually reattaches in
          // this commit, so leave the store for it. If it doesn't, such as when
          // Activity hides it, the effect below assigns the store.
          // https://github.com/ariakit/ariakit/issues/8088
          const releasedElement = releasedElements.get(store);
          if (releasedElement !== element && releasedElement?.isConnected) {
            return;
          }
          releasedElements.delete(store);
          store.setDisclosureElement(element);
          return;
        }
        if (!previousElement) return;
        if (store?.getState().disclosureElement !== previousElement) return;
        releasedElements.set(store, previousElement);
        store.setDisclosureElement(null);
      },
      [store],
    );

    // Assigns the disclosure element whenever it's undefined or disconnected
    // from the DOM.
    useEffect(() => {
      if (disclosureElement?.isConnected) return;
      releasedElements.delete(store);
      store.setDisclosureElement(ref.current);
    }, [disclosureElement, store, open]);

    const onClickProp = props.onClick;
    const toggleOnClickProp = useBooleanEvent(toggleOnClick);
    const [isDuplicate, metadataProps] = useMetadataProps(props, symbol, true);

    const onClick = useEvent((event: MouseEvent<HTMLType>) => {
      onClickProp?.(event);
      if (event.defaultPrevented) return;
      if (isDuplicate) return;
      if (!toggleOnClickProp(event)) return;
      store?.setDisclosureElement(event.currentTarget);
      store?.toggle();
    });

    props = {
      "aria-expanded": expanded,
      "aria-controls": contentId,
      ...metadataProps,
      ...props,
      ref: useMergeRefs(setDisclosureElement, props.ref),
      onClick,
    };

    props = useButton(props);

    return props;
  },
);

/**
 * Renders an element that controls the visibility of a
 * [`DisclosureContent`](https://ariakit.com/reference/disclosure-content)
 * element.
 * @see https://ariakit.com/components/disclosure
 * @example
 * ```jsx {2}
 * <DisclosureProvider>
 *   <Disclosure>Disclosure</Disclosure>
 *   <DisclosureContent>Content</DisclosureContent>
 * </DisclosureProvider>
 * ```
 */
export const Disclosure = forwardRef(function Disclosure(
  props: DisclosureProps,
) {
  const htmlProps = useDisclosure(withDefaultButtonType(props));
  return createElement(TagName, htmlProps);
});

export interface DisclosureOptions<
  T extends ElementType = TagName,
> extends ButtonOptions<T> {
  /**
   * Object returned by the
   * [`useDisclosureStore`](https://ariakit.com/reference/use-disclosure-store)
   * hook. If not provided, the closest
   * [`DisclosureProvider`](https://ariakit.com/reference/disclosure-provider)
   * component's context will be used.
   */
  store?: DisclosureStore;
  /**
   * Determines whether
   * [`toggle`](https://ariakit.com/reference/use-disclosure-store#toggle) will
   * be called on click. This is useful if you want to handle the toggle logic
   * yourself.
   *
   * Live examples:
   * - [Navigation Menubar](https://ariakit.com/examples/menubar-navigation)
   * @default true
   */
  toggleOnClick?: BooleanOrCallback<MouseEvent<HTMLElement>>;
}

export type DisclosureProps<T extends ElementType = TagName> = Props<
  T,
  DisclosureOptions<T>
>;
