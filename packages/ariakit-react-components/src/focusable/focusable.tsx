import {
  useEvent,
  useMergeRefs,
  useMetadataProps,
  useSafeLayoutEffect,
  createElement,
  createHook,
  forwardRef,
  tagNamePropsSymbol,
} from "@ariakit/react-utils";
import type { Options, Props, TagNameProps } from "@ariakit/react-utils";
import {
  addGlobalEventListener,
  isButton,
  isElement,
  isFocusEventOutside,
  isSelfTarget,
  queueBeforeEvent,
  hasFocus,
  isFocusable,
  noop,
  disabledFromProps,
  removeUndefinedValues,
  isSafari,
} from "@ariakit/utils";
import type { BivariantCallback } from "@ariakit/utils";
import type {
  ElementType,
  FocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  SyntheticEvent,
} from "react";
import * as React from "react";
import {
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useEvents } from "./__use-events.ts";
import {
  accessibleWhenDisabledSymbol,
  hasTreeFocus,
  isCompositeMoveKey,
  trulyDisabledAttribute,
} from "./__utils.ts";
import { FocusableContext } from "./focusable-context.tsx";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

const isSafariBrowser = isSafari();

const nativeTabbableMask = 1;
const supportsDisabledMask = 2;
const defaultElementCapabilities = nativeTabbableMask | supportsDisabledMask;

const alwaysFocusVisibleInputTypes = [
  "text",
  "search",
  "url",
  "tel",
  "email",
  "password",
  "number",
  "date",
  "month",
  "week",
  "time",
  "datetime",
  "datetime-local",
];

function isAlwaysFocusVisible(element: HTMLElement) {
  const { tagName, readOnly, type } = element as HTMLInputElement;
  if (tagName === "TEXTAREA" && !readOnly) return true;
  if (tagName === "SELECT" && !readOnly) return true;
  if (tagName === "INPUT" && !readOnly) {
    return alwaysFocusVisibleInputTypes.includes(type);
  }
  if (element.isContentEditable) return true;
  // Take into account custom Ariakit Select within a form.
  const role = element.getAttribute("role");
  if (role === "combobox" && element.dataset.name) {
    return true;
  }
  return false;
}

function isNativeTabbable(tagName?: string) {
  if (!tagName) return true;
  return (
    tagName === "button" ||
    tagName === "summary" ||
    tagName === "input" ||
    tagName === "select" ||
    tagName === "textarea" ||
    tagName === "a"
  );
}

function supportsDisabledAttribute(tagName?: string) {
  if (!tagName) return true;
  return (
    tagName === "button" ||
    tagName === "input" ||
    tagName === "select" ||
    tagName === "textarea"
  );
}

function getElementCapabilities(tagName?: string) {
  let capabilities = 0;
  if (isNativeTabbable(tagName)) {
    capabilities |= nativeTabbableMask;
  }
  if (supportsDisabledAttribute(tagName)) {
    capabilities |= supportsDisabledMask;
  }
  return capabilities;
}

interface ReactWithSyncExternalStore {
  useSyncExternalStore?: <T>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T,
    getServerSnapshot?: () => T,
  ) => T;
}

// See https://github.com/webpack/webpack/issues/14814
const _React: ReactWithSyncExternalStore = { ...React };
const useReactSyncExternalStore = _React.useSyncExternalStore;

function subscribeToNothing() {
  return noop;
}

// Calls the function while React renders on the server or hydrates, because
// React only reads the server snapshot then. The snapshot never changes, so
// this doesn't add a render after hydration. React 17 can't tell a hydration
// render apart, so every render counts as one.
const useServerRender: (onServerRender: () => void) => void =
  useReactSyncExternalStore
    ? (onServerRender) => {
        useReactSyncExternalStore(subscribeToNothing, noop, onServerRender);
      }
    : (onServerRender) => onServerRender();

interface GetTabIndexParams {
  focusable: boolean;
  trulyDisabled: boolean;
  nativeTabbable: boolean;
  supportsDisabled: boolean;
  safariTabIndex: boolean;
  tabIndexProp?: number;
}

function isNativeSubmitControl(element: HTMLElement) {
  if (element.tagName === "BUTTON") {
    const { type } = element as HTMLButtonElement;
    return type === "submit";
  }
  if (element.tagName === "INPUT") {
    const { type } = element as HTMLInputElement;
    return type === "submit" || type === "image";
  }
  return false;
}

function getTabIndex({
  focusable,
  trulyDisabled,
  nativeTabbable,
  supportsDisabled,
  safariTabIndex,
  tabIndexProp,
}: GetTabIndexParams) {
  if (!focusable) return tabIndexProp;
  if (trulyDisabled) {
    if (nativeTabbable && !supportsDisabled) {
      // Anchor, audio and video tags don't support the `disabled` attribute. We
      // must pass tabIndex={-1} so they don't receive focus on tab.
      return -1;
    }
    // Elements that support the `disabled` attribute don't need tabIndex.
    return;
  }
  if (nativeTabbable) {
    // On Safari, buttons and button-like inputs (checkboxes, radios, submit,
    // reset, etc.) require an explicit tabIndex to receive focus on mousedown.
    if (safariTabIndex && tabIndexProp == null) {
      return 0;
    }
    return tabIndexProp;
  }
  // If the element is enabled and is not natively tabbable, we have to fallback
  // tabIndex={0}.
  return tabIndexProp ?? 0;
}

// An element that has focus doesn't trigger a blur event when it becomes
// hidden, so we observe it and check if it's still focusable.
function observeUnfocusable(element: HTMLElement, onUnfocusable: () => void) {
  if (typeof IntersectionObserver === "undefined") return;
  const observer = new IntersectionObserver(() => {
    if (isFocusable(element)) return;
    onUnfocusable();
  });
  observer.observe(element);
  return () => observer.disconnect();
}

let hasInstalledGlobalEventListeners = false;

// isKeyboardModality should be true by default.
let isKeyboardModality = true;

function onGlobalMouseDown(event: MouseEvent) {
  const target = event.target;
  // If the target element is already focus-visible, we keep the keyboard
  // modality.
  if (isElement(target) && !target.hasAttribute("data-focus-visible")) {
    isKeyboardModality = false;
  }
}

function onGlobalKeyDown(event: KeyboardEvent) {
  // Composite items navigate on these keys without checking modifiers, and
  // grids treat Ctrl+Home and Ctrl+End as first and last item, so the modified
  // gesture moves focus just like the unmodified one.
  // https://github.com/ariakit/ariakit/issues/7099
  if (isCompositeMoveKey(event.key)) {
    isKeyboardModality = true;
    return;
  }
  if (event.metaKey) return;
  if (event.ctrlKey) return;
  if (event.altKey) {
    // Safari moves focus with Option+Tab when the macOS keyboard navigation
    // setting is off, so that gesture is keyboard navigation rather than a
    // shortcut. Every other Alt-modified non-navigation key still keeps the
    // current modality, since Option types special characters on macOS.
    // https://github.com/ariakit/ariakit/issues/7094
    if (!isSafariBrowser) return;
    if (event.key !== "Tab") return;
  }
  isKeyboardModality = true;
}

// Determines whether the user is using a keyboard to navigate the site or not.
function installGlobalEventListeners() {
  if (hasInstalledGlobalEventListeners) return;
  addGlobalEventListener("mousedown", onGlobalMouseDown, true);
  addGlobalEventListener("keydown", onGlobalKeyDown, true);
  hasInstalledGlobalEventListeners = true;
}

/**
 * Returns props to create a `Focusable` component.
 * @see https://ariakit.com/components/focusable
 * @example
 * ```jsx
 * const props = useFocusable();
 * <Role {...props}>Focusable</Role>
 * ```
 */
export const useFocusable = createHook<TagName, FocusableOptions>(
  function useFocusable({
    focusable = true,
    accessibleWhenDisabled,
    autoFocus,
    onFocusVisible,
    ...props
  }) {
    const ref = useRef<HTMLType>(null);
    const [parentAccessibleWhenDisabled, metadataProps] = useMetadataProps(
      props,
      accessibleWhenDisabledSymbol,
      accessibleWhenDisabled,
    );
    accessibleWhenDisabled ??= parentAccessibleWhenDisabled;

    const disabled = focusable && disabledFromProps(props);
    const trulyDisabled = disabled && !accessibleWhenDisabled;
    // The data-focus-visible attribute is set directly on the element. This
    // state only passes it as a prop to a component in the render prop, so
    // other elements don't use it. Otherwise, each focus move would render the
    // previous and the next element again without changing them.
    const [focusVisible, setFocusVisible] = useState(false);
    const hasRenderComponent =
      !!props.render &&
      !(isValidElement(props.render) && typeof props.render.type === "string");
    // Tells whether the element is focus-visible, and if the state knows it.
    const focusVisibleRef = useRef<"element" | "state" | null>(null);
    const observerCleanupRef = useRef<(() => void) | null>(null);
    const cleanupFocusVisible = useCallback((element: HTMLElement | null) => {
      observerCleanupRef.current?.();
      observerCleanupRef.current = null;
      focusVisibleRef.current = null;
      element?.removeAttribute("data-focus-visible");
    }, []);

    // The handlers below apply focus-visible from a queued callback, which can
    // run after these props change.
    const canBeFocusVisible = useEvent(() => focusable && !trulyDisabled);

    // Every focusable element runs this effect on mount, so these steps share
    // it instead of using one effect each.
    useEffect(() => {
      const element = ref.current;
      if (focusable) {
        installGlobalEventListeners();
      }
      // When the focusable element is disabled, it doesn't trigger a blur
      // event, and turning focusable off disables the blur handler below. Clear
      // the internal focus-visible state here in both cases.
      if (!focusable || trulyDisabled) {
        cleanupFocusVisible(element);
        if (focusVisible) {
          setFocusVisible(false);
        }
      }
      let disconnect: (() => void) | undefined;
      if (focusable && focusVisible && element) {
        disconnect = observeUnfocusable(element, () => {
          focusVisibleRef.current = null;
          setFocusVisible(false);
        });
      }
      // A queued callback can make the element focus-visible before React runs
      // the cleanup below, which disconnects the new observer.
      if (element && focusVisibleRef.current === "element") {
        observerCleanupRef.current ??=
          observeUnfocusable(element, () => cleanupFocusVisible(element)) ??
          null;
      }
      return () => {
        disconnect?.();
        observerCleanupRef.current?.();
        observerCleanupRef.current = null;
      };
    }, [focusable, trulyDisabled, focusVisible, cleanupFocusVisible]);

    const onKeyPressCaptureProp = props.onKeyPressCapture;
    const onMouseDownCaptureProp = props.onMouseDownCapture;
    const onClickCaptureProp = props.onClickCapture;
    const onAuxClickCaptureProp = props.onAuxClickCapture;

    // Disable events when the element is disabled.
    const disableEvent = (event: SyntheticEvent) => {
      if (event.defaultPrevented) return;
      if (!disabled) return;
      event.stopPropagation();
      event.preventDefault();
    };

    const onKeyPressCapture = (event: ReactKeyboardEvent<HTMLType>) => {
      onKeyPressCaptureProp?.(event);
      disableEvent(event);
    };

    const onMouseDownCapture = (event: ReactMouseEvent<HTMLType>) => {
      onMouseDownCaptureProp?.(event);
      disableEvent(event);
    };

    const onClickCapture = (event: ReactMouseEvent<HTMLType>) => {
      onClickCaptureProp?.(event);
      disableEvent(event);
    };

    // A middle click fires auxclick instead of click, and preventing mousedown
    // doesn't stop it, so a disabled element rendered as a link would still
    // open its destination. See https://github.com/ariakit/ariakit/issues/7153
    const onAuxClickCapture = (event: ReactMouseEvent<HTMLType>) => {
      onAuxClickCaptureProp?.(event);
      disableEvent(event);
    };

    const handleFocusVisible = (
      event: SyntheticEvent<HTMLType>,
      currentTarget?: HTMLType,
    ) => {
      if (currentTarget) {
        event.currentTarget = currentTarget;
      }
      if (!focusable) return;
      const element = event.currentTarget;
      if (!element) return;
      // Some extensions like 1password dispatches some keydown events on
      // autofill and immediately moves focus to the next field. That's why we
      // need to check if the current element is still focused.
      if (!hasTreeFocus(element)) return;
      onFocusVisible?.(event);
      if (event.defaultPrevented) return;
      if (!canBeFocusVisible()) return;
      // Make sure data-focus-visible is applied visually at the same time as
      // other data attributes like data-active-item. See
      // https://github.com/ariakit/ariakit/issues/4083
      element.dataset.focusVisible = "true";
      focusVisibleRef.current = "element";
      // React 19's useFormStatus may lose the pending state when local
      // component state changes while a native submit control is pending.
      if (!hasRenderComponent || isNativeSubmitControl(element)) {
        observerCleanupRef.current?.();
        observerCleanupRef.current =
          observeUnfocusable(element, () => cleanupFocusVisible(element)) ??
          null;
        return;
      }
      focusVisibleRef.current = "state";
      setFocusVisible(true);
    };

    const onKeyDownCaptureProp = props.onKeyDownCapture;

    const onKeyDownCapture = (event: ReactKeyboardEvent<HTMLType>) => {
      onKeyDownCaptureProp?.(event);
      if (event.defaultPrevented) return;
      if (!focusable) return;
      if (focusVisible) return;
      if (focusVisibleRef.current) return;
      const hasModifier = event.metaKey || event.altKey || event.ctrlKey;
      // This guard also matters when the key moves nothing, such as the last
      // item of a composite that doesn't loop: no focus event fires, so this
      // handler is the only path that applies data-focus-visible.
      // https://github.com/ariakit/ariakit/issues/7099
      if (hasModifier && !isCompositeMoveKey(event.key)) return;
      if (!isSelfTarget(event)) return;
      const element = event.currentTarget;
      const applyFocusVisible = () => handleFocusVisible(event, element);
      queueBeforeEvent(element, "focusout", applyFocusVisible);
    };

    const hideFocusVisible = (element: HTMLElement) => {
      if (focusVisibleRef.current) {
        cleanupFocusVisible(element);
      }
      setFocusVisible(false);
    };

    const onFocusCaptureProp = props.onFocusCapture;

    const onFocusCapture = (event: FocusEvent<HTMLType>) => {
      onFocusCaptureProp?.(event);
      if (event.defaultPrevented) return;
      if (!focusable) return;
      if (!isSelfTarget(event)) {
        hideFocusVisible(event.currentTarget);
        return;
      }
      const element = event.currentTarget;
      const applyFocusVisible = () => handleFocusVisible(event, element);
      if (isKeyboardModality || isAlwaysFocusVisible(event.target)) {
        queueBeforeEvent(event.target, "focusout", applyFocusVisible);
      } else {
        hideFocusVisible(element);
      }
    };

    const onBlurProp = props.onBlur;

    // Note: Can't use onBlurCapture here otherwise it will not work with
    // CompositeItem's with the virtualFocus state set to true.
    const onBlur = (event: FocusEvent<HTMLType>) => {
      onBlurProp?.(event);
      if (!focusable) return;
      if (!isFocusEventOutside(event)) return;
      // Since we set the data-focus-visible attribute on the element in the
      // handleFocusVisible function, we remove it directly here. Otherwise, the
      // attribute might not be removed on lower-end devices.
      const hasState = focusVisible || focusVisibleRef.current === "state";
      cleanupFocusVisible(event.currentTarget);
      // React can render again even if the state is already false, and each
      // arrow key in a list blurs an item.
      if (hasState) {
        setFocusVisible(false);
      }
    };

    const events = useEvents({
      onKeyPressCapture,
      onMouseDownCapture,
      onClickCapture,
      onAuxClickCapture,
      onKeyDownCapture,
      onFocusCapture,
      onBlur,
    });

    const shouldAutoFocusOnShow = useContext(FocusableContext);

    // The native autoFocus prop is problematic in many ways. For example, when
    // an element has the native autofocus attribute, the focus event will be
    // triggered before React effects (even layout effects) and before refs are
    // assigned. This means we won't have access to the element's ref or
    // anything else that's set up by React effects on the onFocus event. So we
    // don't pass the autoFocus prop to the element and instead manually focus
    // the element when it's mounted. The order in which this effect runs also
    // matters. See https://x.com/diegohaz/status/1408180632933388289
    const autoFocusRef = useEvent((element: HTMLElement | null) => {
      if (!focusable) return;
      if (!autoFocus) return;
      if (!element) return;
      if (!shouldAutoFocusOnShow(element)) return;
      // We have to queue focus so other effects and refs can be applied first.
      // See select-animated example.
      queueMicrotask(() => {
        if (hasFocus(element)) return;
        if (!isFocusable(element)) return;
        element.focus();
      });
    });

    // createElement usually knows the tag, and gets the props for it from the
    // function below. We detect the tag from the element when a component in
    // the render prop chooses it, and when the HTML comes from the server. That
    // HTML must keep the native tab order, because composite items don't know
    // yet which one is active. Track only the element capabilities that affect
    // the returned props so resolving the default native element doesn't
    // require another render.
    const [elementCapabilities, setElementCapabilities] = useState(
      defaultElementCapabilities,
    );
    const tagNameRef = useRef<"pending" | "known" | "detect">("pending");
    tagNameRef.current = "pending";
    useServerRender(() => {
      tagNameRef.current = "detect";
    });
    const renderType = isValidElement(props.render)
      ? props.render.type
      : typeof props.render;

    useSafeLayoutEffect(() => {
      if (tagNameRef.current === "known") return;
      const element = ref.current;
      if (!element) return;
      const nextCapabilities = getElementCapabilities(
        element.tagName.toLowerCase(),
      );
      if (nextCapabilities === elementCapabilities) return;
      setElementCapabilities(nextCapabilities);
      // oxlint-disable-next-line exhaustive-deps -- detect only for a new type
    }, [renderType]);

    // On Safari, buttons and button-like inputs don't receive focus on
    // mousedown. We detect this from the DOM element (not props) so it works
    // with render={<input type="submit" />} and custom components.
    const [safariTabIndex, setSafariTabIndex] = useState(false);

    if (isSafariBrowser) {
      useEffect(() => {
        if (!focusable) return;
        const element = ref.current;
        if (!element) return;
        const { type } = element as HTMLInputElement;
        const isNativeCheckboxOrRadio =
          element.tagName === "INPUT" &&
          (type === "checkbox" || type === "radio");
        setSafariTabIndex(isButton(element) || isNativeCheckboxOrRadio);
      }, [focusable, renderType]);
    }

    const tabIndexProp = props.tabIndex;

    const getCapabilityProps = (capabilities: number) => {
      const nativeTabbable = focusable && !!(capabilities & nativeTabbableMask);
      const supportsDisabled =
        focusable && !!(capabilities & supportsDisabledMask);
      return {
        tabIndex: getTabIndex({
          focusable,
          trulyDisabled,
          nativeTabbable,
          supportsDisabled,
          safariTabIndex,
          tabIndexProp,
        }),
        disabled: supportsDisabled && trulyDisabled ? true : undefined,
      };
    };

    const capabilityProps = getCapabilityProps(elementCapabilities);

    const styleProp = props.style;
    const style = useMemo(() => {
      if (trulyDisabled) {
        return { pointerEvents: "none" as const, ...styleProp };
      }
      return styleProp;
    }, [trulyDisabled, styleProp]);

    props = {
      "data-focus-visible": (focusable && focusVisible) || undefined,
      "data-autofocus": autoFocus || undefined,
      "aria-disabled": disabled || undefined,
      ...props,
      ...metadataProps,
      ref: useMergeRefs(ref, autoFocusRef, props.ref),
      style,
      ...capabilityProps,
      // Placed after the spread so the innermost active Focusable writes its
      // exact result. An inactive layer removes outer values so CompositeItem
      // can fall back to its own disabled state.
      [trulyDisabledAttribute]: disabled ? trulyDisabled : undefined,
      // TODO: Add contentEditable coverage.
      contentEditable: disabled ? undefined : props.contentEditable,
      ...events,
    };

    // Higher-level hooks such as useMenu compute defaults after useDialog has
    // called this hook. Keep direct hook composition protected too.
    const htmlProps: typeof props & TagNameProps = removeUndefinedValues(props);

    htmlProps[tagNamePropsSymbol] = (tagName, currentProps) => {
      if (tagNameRef.current === "detect") return;
      tagNameRef.current = "known";
      const capabilities = getElementCapabilities(tagName);
      if (capabilities === elementCapabilities) return;
      const nextProps = getCapabilityProps(capabilities);
      // A hook that runs after this one can replace these props.
      if (currentProps.tabIndex !== capabilityProps.tabIndex) {
        nextProps.tabIndex = currentProps.tabIndex;
      }
      if (currentProps.disabled !== capabilityProps.disabled) {
        nextProps.disabled = currentProps.disabled;
      }
      return nextProps;
    };

    return htmlProps;
  },
);

/**
 * Renders a focusable element. When this element gains keyboard focus, it gets
 * a
 * [`data-focus-visible`](https://ariakit.com/guide/styling#data-focus-visible)
 * attribute and triggers the
 * [`onFocusVisible`](https://ariakit.com/reference/focusable#onfocusvisible)
 * prop.
 *
 * The `Focusable` component supports the
 * [`disabled`](https://ariakit.com/reference/focusable#disabled) prop for all
 * elements, even those not supporting the native `disabled` attribute. Disabled
 * elements using the `Focusable` component may be still accessible via keyboard
 * by using the the
 * [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled)
 * prop.
 * @see https://ariakit.com/components/focusable
 * @example
 * ```jsx
 * <Focusable>Focusable</Focusable>
 * ```
 */
export const Focusable = forwardRef(function Focusable(props: FocusableProps) {
  const htmlProps = useFocusable(props);
  return createElement(TagName, htmlProps);
});

export interface FocusableOptions<
  _T extends ElementType = TagName,
> extends Options {
  /**
   * Determines if the element is disabled. This sets the `aria-disabled`
   * attribute accordingly, enabling support for all elements, including those
   * that don't support the native `disabled` attribute.
   *
   * This feature can be combined with the
   * [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled)
   * prop to make disabled elements still accessible via keyboard.
   *
   * **Note**: For this prop to work, the
   * [`focusable`](https://ariakit.com/reference/command#focusable) prop must be
   * set to `true`, if it's not set by default.
   *
   * Live examples:
   * - [Submenu](https://ariakit.com/examples/menu-nested)
   * - [Combobox with Tabs](https://ariakit.com/examples/combobox-tabs)
   * - [Context Menu](https://ariakit.com/examples/menu-context-menu)
   * @default false
   */
  disabled?: boolean;
  /**
   * Automatically focuses the element upon mounting, similar to the native
   * `autoFocus` prop. This addresses an issue where the element with the native
   * `autoFocus` attribute might receive focus before React effects are
   * executed.
   *
   * The `autoFocus` prop can also be used with
   * [Focusable](https://ariakit.com/components/focusable) elements within a
   * [Dialog](https://ariakit.com/components/dialog) component, establishing the
   * initial focus as the dialog opens.
   *
   * **Note**: For this prop to work, the
   * [`focusable`](https://ariakit.com/reference/command#focusable) prop must be
   * set to `true`, if it's not set by default.
   *
   * Live examples:
   * - [Warning on Dialog
   *   hide](https://ariakit.com/examples/dialog-hide-warning)
   * - [Dialog with React
   *   Router](https://ariakit.com/examples/dialog-react-router)
   * - [Nested Dialog](https://ariakit.com/examples/dialog-nested)
   * @default false
   */
  autoFocus?: boolean;
  /**
   * Determines if [Focusable](https://ariakit.com/components/focusable)
   * features should be active on non-native focusable elements.
   *
   * **Note**: This prop only turns off the additional features provided by the
   * [`Focusable`](https://ariakit.com/reference/focusable) component.
   * Non-native focusable elements will lose their focusability entirely.
   * However, native focusable elements will retain their inherent focusability,
   * but without added features such as improved
   * [`autoFocus`](https://ariakit.com/reference/focusable#autofocus),
   * [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled),
   * [`onFocusVisible`](https://ariakit.com/reference/focusable#onfocusvisible),
   * etc.
   * @default true
   */
  focusable?: boolean;
  /**
   * Indicates whether the element should be focusable even when it is
   * [`disabled`](https://ariakit.com/reference/focusable#disabled).
   *
   * This is important when discoverability is a concern. For example:
   *
   * > A toolbar in an editor contains a set of special smart paste functions
   * that are disabled when the clipboard is empty or when the function is not
   * applicable to the current content of the clipboard. It could be helpful to
   * keep the disabled buttons focusable if the ability to discover their
   * functionality is primarily via their presence on the toolbar.
   *
   * Learn more on [Focusability of disabled
   * controls](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#focusabilityofdisabledcontrols).
   *
   * Live examples:
   * - [Combobox with Tabs](https://ariakit.com/examples/combobox-tabs)
   * - [Command Menu with
   *   Tabs](https://ariakit.com/examples/dialog-combobox-tab-command-menu)
   */
  accessibleWhenDisabled?: boolean;
  /**
   * Custom event handler invoked when the element gains focus through keyboard
   * interaction or a key press occurs while the element is in focus. This is
   * the programmatic equivalent of the
   * [`data-focus-visible`](https://ariakit.com/guide/styling#data-focus-visible)
   * attribute.
   *
   * **Note**: For this prop to work, the
   * [`focusable`](https://ariakit.com/reference/command#focusable) prop must be
   * set to `true`, if it's not set by default.
   *
   * Live examples:
   * - [Navigation Menubar](https://ariakit.com/examples/menubar-navigation)
   * - [Custom Checkbox](https://ariakit.com/examples/checkbox-custom)
   */
  onFocusVisible?: BivariantCallback<
    (event: SyntheticEvent<HTMLElement>) => void
  >;
}

export type FocusableProps<T extends ElementType = TagName> = Props<
  T,
  FocusableOptions<T>
>;
