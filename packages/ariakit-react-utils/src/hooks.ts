/**
 * React hooks for refs, events, ids, effects, and element metadata.
 * @module Hooks
 */

import {
  canUseDOM,
  addGlobalEventListener,
  getKeys,
  noop,
} from "@ariakit/utils";
import type { AnyFunction } from "@ariakit/utils";
import type {
  ComponentType,
  DependencyList,
  EffectCallback,
  MutableRefObject,
  MouseEvent as ReactMouseEvent,
  Ref,
  RefCallback,
  RefObject,
  SetStateAction,
} from "react";
import * as React from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { setRef } from "./misc.ts";
import type { WrapElement } from "./types.ts";

interface ReactWithOptionalHooks {
  useId?: () => string;
  useDeferredValue?: <T>(value: T) => T;
  useInsertionEffect?: (
    effect: EffectCallback,
    dependencies?: DependencyList,
  ) => void;
  useSyncExternalStore?: <T>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T,
    getServerSnapshot: () => T,
  ) => T;
}

// See https://github.com/webpack/webpack/issues/14814
const _React: ReactWithOptionalHooks = { ...React };
const useReactId = _React.useId;
const useReactDeferredValue = _React.useDeferredValue;
const useReactInsertionEffect = _React.useInsertionEffect;
const useReactSyncExternalStore = _React.useSyncExternalStore;

// Select once per loaded React version so every render uses the same hook.
const useEventUpdate =
  useReactInsertionEffect ?? ((callback: () => void) => callback());

interface MergedRefEffect {
  ref: Ref<any>;
  cleanup?: () => void;
}

/**
 * `React.useLayoutEffect` that fallbacks to `React.useEffect` on server side.
 */
export const useSafeLayoutEffect = canUseDOM ? useLayoutEffect : useEffect;

/**
 * Returns a value that never changes even if the argument is updated.
 * @example
 * function Component({ prop }) {
 *   const initialProp = useInitialValue(prop);
 * }
 */
export function useInitialValue<T>(value: T | (() => T)) {
  const [initialValue] = useState(value);
  return initialValue;
}

/**
 * Creates a `React.RefObject` that is constantly updated with the incoming
 * value.
 * @example
 * function Component({ prop }) {
 *   const propRef = useLiveRef(prop);
 * }
 */
export function useLiveRef<T>(value: T) {
  const ref = useRef(value);
  useSafeLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

function createEventHandler() {
  let current: AnyFunction | undefined = () => {
    throw new Error("Cannot call an event handler while rendering.");
  };
  return {
    handler: (...args: any[]) => current?.(...args),
    update: (callback?: AnyFunction) => {
      current = callback;
    },
  };
}

/**
 * Creates a stable callback function that has access to the latest state and
 * can be used within event handlers and effect callbacks. Throws when used in
 * the render phase.
 * @example
 * function Component(props) {
 *   const onClick = useEvent(props.onClick);
 *   React.useEffect(() => {}, [onClick]);
 * }
 */
export function useEvent<T extends AnyFunction>(callback?: T) {
  // Keep the latest callback and the handler in one hook. Components call
  // useEvent many times, and each React hook adds to the cost of a render. It
  // must be state because React can discard a memo, and code that keeps the old
  // handler would then call an old callback.
  const [event] = useState(createEventHandler);
  useEventUpdate(() => event.update(callback));
  return event.handler as T;
}

/**
 * Calls `useEvent` once for all the callbacks of a component, and returns an
 * object with a stable function for each callback. Every React hook and effect
 * adds to the cost of each render, which is noticeable when a page renders many
 * instances of a component. The object must always have the same keys.
 * @example
 * function Component(props) {
 *   const events = useEvents({
 *     onFocus: (event) => props.onFocus?.(event),
 *     onBlur: (event) => props.onBlur?.(event),
 *   });
 *   return <button {...props} {...events} />;
 * }
 */
export function useEvents<T extends Record<keyof T, AnyFunction>>(
  callbacks: T,
): T {
  const call = useEvent((name: keyof T, args: unknown[]) =>
    callbacks[name](...args),
  );
  const [events] = useState(() => {
    const events = { ...callbacks };
    for (const name of getKeys(callbacks)) {
      const event: AnyFunction = (...args) => call(name, args);
      events[name] = event as T[keyof T];
    }
    return events;
  });
  return events;
}

/**
 * Creates a React state that calls a callback function whenever the state
 * changes and rolls back to the previous state on cleanup.
 */
export function useTransactionState<T>(
  callback?: ((state: SetStateAction<T | null>) => void) | null,
) {
  const [state, setState] = useState<T | null>(null);

  useSafeLayoutEffect(() => {
    if (state == null) return;
    if (!callback) return;
    let prevState: T | null = null;
    callback((prev) => {
      prevState = prev;
      return state;
    });
    return () => {
      callback(prevState);
    };
  }, [state, callback]);

  return [state, setState] as const;
}

/**
 * Merges React Refs into a single memoized function ref so you can pass it to
 * an element.
 * @example
 * const Component = React.forwardRef((props, ref) => {
 *   const internalRef = React.useRef();
 *   return <div {...props} ref={useMergeRefs(internalRef, ref)} />;
 * });
 */
export function useMergeRefs(...refs: Array<Ref<any> | undefined>) {
  return useMemo(() => {
    if (!refs.some(Boolean)) return;
    return (value: unknown) => {
      const refEffects: MergedRefEffect[] = [];

      for (const ref of refs) {
        if (!ref) continue;
        const cleanup = setRef(ref, value);
        refEffects.push({
          ref,
          cleanup: typeof cleanup === "function" ? cleanup : undefined,
        });
      }

      if (!refEffects.some((effect) => effect.cleanup)) return;

      return () => {
        for (const { ref, cleanup } of refEffects) {
          if (cleanup) {
            cleanup();
          } else {
            // React only sees the merged ref, so its cleanup replaces the usual
            // null call for all refs. Child refs that didn't return a cleanup
            // still need the null detach they would receive alone.
            setRef(ref, null);
          }
        }
      };
    };
    // Variadic refs prevent using an array literal for the dependencies.
    // oxlint-disable-next-line exhaustive-deps, react/use-memo -- variadic refs
  }, refs);
}

function useIdPolyfill(defaultId?: string): string | undefined {
  const [id, setId] = useState(defaultId);
  useSafeLayoutEffect(() => {
    if (defaultId || id) return;
    const random = Math.random().toString(36).slice(2, 8);
    setId(`id-${random}`);
  }, [defaultId, id]);
  return defaultId || id;
}

function useReactIdWithDefault(defaultId?: string): string | undefined {
  // This implementation is selected only when React provides useId.
  const id = useReactId!();
  return defaultId || id;
}

// Select once per loaded React version so every render uses the same hook.
const useCompatibleId = useReactId ? useReactIdWithDefault : useIdPolyfill;

/**
 * Generates a unique ID. Uses React's useId if available.
 */
export function useId(defaultId?: string): string | undefined {
  return useCompatibleId(defaultId);
}

function useDeferredValuePolyfill<T>(value: T): T {
  const [deferredValue, setDeferredValue] = useState(value);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setDeferredValue(value));
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return deferredValue;
}

// Select once per loaded React version so every render uses the same hook.
const useCompatibleDeferredValue =
  useReactDeferredValue ?? useDeferredValuePolyfill;

/**
 * Uses React's useDeferredValue if available.
 */
export function useDeferredValue<T>(value: T): T {
  return useCompatibleDeferredValue(value);
}

// The three hooks below only need to know which snapshot React reads. It reads
// the server snapshot on the server and while it hydrates, and the client
// snapshot in the other renders.
function subscribeToNothing() {
  return noop;
}

function getClientSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}

// React 17 doesn't have useSyncExternalStore and can't tell that it hydrates,
// so every render counts as a server render.
function useServerSnapshot<T>(
  _subscribe: (onStoreChange: () => void) => () => void,
  _getSnapshot: () => T,
  getServerSnapshot: () => T,
) {
  return getServerSnapshot();
}

// Select once per loaded React version so every render uses the same hook.
const useCompatibleSyncExternalStore =
  useReactSyncExternalStore ?? useServerSnapshot;

/**
 * Returns `false` on the server and while React hydrates, and `true` in the
 * other renders. The component renders again after it hydrates. In React 17,
 * which can't tell that it hydrates, this is always `false`.
 * @example
 * function Component() {
 *   const clientRender = useClientRender();
 *   return clientRender ? <Chart /> : <ChartSkeleton />;
 * }
 */
export function useClientRender() {
  return useCompatibleSyncExternalStore(
    subscribeToNothing,
    getClientSnapshot,
    getServerSnapshot,
  );
}

/**
 * Calls a function while the component renders on the server or hydrates. This
 * doesn't add a render after hydration. React can call the function more than
 * once in the same render, and the function must not return a value. In React
 * 17, which can't tell that it hydrates, this calls the function in every
 * render.
 * @example
 * function Component() {
 *   const isServerRenderRef = React.useRef(false);
 *   isServerRenderRef.current = false;
 *   useServerRender(() => {
 *     isServerRenderRef.current = true;
 *   });
 * }
 */
export function useServerRender(onServerRender: () => void) {
  // Both snapshots are undefined, so React doesn't render again after
  // hydration.
  useCompatibleSyncExternalStore(subscribeToNothing, noop, onServerRender);
}

/**
 * Runs a layout effect once after the component hydrates HTML from the server,
 * without an added render. It doesn't run when the component mounts on the
 * client. The effect must not return a cleanup function, because React can run
 * the cleanup, such as in Strict Mode, and the effect doesn't run again. In
 * React 17, which can't tell that it hydrates, the effect never runs.
 * @example
 * function Component() {
 *   const ref = React.useRef(null);
 *   useHydrationEffect(() => {
 *     console.log("Hydrated", ref.current);
 *   });
 *   return <div ref={ref} />;
 * }
 */
export function useHydrationEffect(effect: EffectCallback) {
  const isHydratingRef = useRef(false);
  useServerRender(() => {
    isHydratingRef.current = true;
  });
  useSafeLayoutEffect(() => {
    // In React 17, useServerRender calls its function in every render, so the
    // ref is also true when the component mounts on the client.
    if (!useReactSyncExternalStore) return;
    if (!isHydratingRef.current) return;
    isHydratingRef.current = false;
    return effect();
    // oxlint-disable-next-line exhaustive-deps -- run once after hydration
  }, []);
}

/**
 * Returns the tag name by parsing an element ref.
 * @example
 * function Component(props) {
 *   const ref = React.useRef();
 *   const tagName = useTagName(ref, "button"); // div
 *   return <div ref={ref} {...props} />;
 * }
 */
export function useTagName(
  refOrElement?: RefObject<HTMLElement | null> | HTMLElement | null,
  type?: string | ComponentType,
) {
  const stringOrUndefined = (type?: string | ComponentType) => {
    if (typeof type !== "string") return;
    return type;
  };

  const [tagName, setTagName] = useState(() => stringOrUndefined(type));

  useSafeLayoutEffect(() => {
    const element =
      refOrElement && "current" in refOrElement
        ? refOrElement.current
        : refOrElement;
    const nextTagName =
      element?.tagName.toLowerCase() || stringOrUndefined(type);
    // Setting the same value doesn't render now, but React keeps the update in
    // the queue. The next update that has a lower priority than a click, such
    // as one from a timer, would then render twice.
    if (nextTagName === tagName) return;
    setTagName(nextTagName);
    // The state is only compared, so its changes must not run this again.
    // oxlint-disable-next-line exhaustive-deps -- see above
  }, [refOrElement, type]);

  return tagName;
}

/**
 * Returns the attribute value of an element.
 * @example
 * function Component(props) {
 *   // A ref object isn't read again when its element mounts later, such as in a
 *   // portal, so keep the element in a state.
 *   const [element, setElement] = React.useState(null);
 *   const role = useAttribute(element, "role", props.role);
 *   return <div ref={setElement} {...props} />;
 * }
 */
export function useAttribute(
  refOrElement: RefObject<HTMLElement | null> | HTMLElement | null,
  attributeName: string,
  defaultValue?: string,
) {
  const initialValue = useInitialValue(defaultValue);
  const [attribute, setAttribute] = useState(initialValue);

  useEffect(() => {
    const element =
      refOrElement && "current" in refOrElement
        ? refOrElement.current
        : refOrElement;
    if (!element) return;

    const callback = () => {
      const value = element.getAttribute(attributeName);
      setAttribute(value == null ? initialValue : value);
    };

    const observer = new MutationObserver(callback);
    observer.observe(element, { attributeFilter: [attributeName] });

    callback();

    return () => observer.disconnect();
  }, [refOrElement, attributeName, initialValue]);

  return attribute;
}

/**
 * A `React.useEffect` that will not run on the first render.
 */
export function useUpdateEffect(effect: EffectCallback, deps?: DependencyList) {
  const mounted = useRef(false);

  useEffect(() => {
    if (mounted.current) {
      return effect();
    }
    mounted.current = true;
    // Caller-provided dependencies prevent using an array literal here.
    // oxlint-disable-next-line exhaustive-deps -- public deps API
  }, deps);

  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
}

/**
 * A `React.useLayoutEffect` that will not run on the first render.
 */
export function useUpdateLayoutEffect(
  effect: EffectCallback,
  deps?: DependencyList,
) {
  const mounted = useRef(false);

  useSafeLayoutEffect(() => {
    if (mounted.current) {
      return effect();
    }
    mounted.current = true;
    // Caller-provided dependencies prevent using an array literal here.
    // oxlint-disable-next-line exhaustive-deps -- public deps API
  }, deps);

  useSafeLayoutEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
}

/**
 * A React hook similar to `useState` and `useReducer`, but with the only
 * purpose of re-rendering the component.
 */
export function useForceUpdate() {
  return useReducer(() => [], []);
}

/**
 * Returns an event callback similar to `useEvent`, but this also accepts a
 * boolean value, which will be turned into a function.
 */
export function useBooleanEvent<T extends unknown[]>(
  booleanOrCallback: boolean | ((...args: T) => boolean),
) {
  return useEvent(
    typeof booleanOrCallback === "function"
      ? booleanOrCallback
      : () => booleanOrCallback,
  );
}

/**
 * Returns props with an additional `wrapElement` prop.
 */
export function useWrapElement<P>(
  props: P & { wrapElement?: WrapElement },
  callback: WrapElement,
  deps: DependencyList = [],
): P & { wrapElement: WrapElement } {
  const wrapElement: WrapElement = useCallback(
    (element) => {
      if (props.wrapElement) {
        element = props.wrapElement(element);
      }
      return callback(element);
    },
    // Caller-provided dependencies prevent using an array literal here.
    // oxlint-disable-next-line exhaustive-deps, react/use-memo -- public deps API
    [...deps, props.wrapElement],
  );

  return { ...props, wrapElement };
}

/**
 * Merges the portalRef prop and returns a `domReady` to be used in the
 * components that use Portal underneath.
 */
export function usePortalRef(
  portalProp = false,
  portalRefProp?:
    | RefCallback<HTMLElement>
    | MutableRefObject<HTMLElement | null>,
) {
  const [portalNode, setPortalNode] = useState<HTMLElement | null>(null);
  const portalRef = useMergeRefs(setPortalNode, portalRefProp);
  const domReady = !portalProp || portalNode;
  return { portalRef, portalNode, domReady };
}

/**
 * A hook that passes metadata props around without leaking them to the DOM.
 */
export function useMetadataProps<T, K extends keyof any>(
  props: { onLoadedMetadataCapture?: AnyFunction & { [key in K]?: T } },
  key: K,
  value: T,
) {
  const parent = props.onLoadedMetadataCapture;
  const onLoadedMetadataCapture = useMemo(() => {
    return Object.assign(
      // The React Compiler hoists a function expression that captures nothing
      // to module scope, so every call would add metadata to the same
      // function. Binding creates a new function for each result.
      // https://github.com/ariakit/ariakit/issues/7633
      noop.bind(null),
      parent,
      ...(value !== undefined ? [{ [key]: value }] : []),
    );
  }, [parent, key, value]);

  return [parent?.[key], { onLoadedMetadataCapture }] as const;
}

let hasInstalledGlobalEventListeners = false;

/**
 * Returns a function that checks whether the mouse is moving.
 */
export function useIsMouseMoving() {
  useEffect(() => {
    if (hasInstalledGlobalEventListeners) return;
    // We're not returning the event listener cleanup function here because we
    // may lose some events if this component is unmounted, but others are still
    // mounted.
    addGlobalEventListener("mousemove", setMouseMoving, true);
    // See https://github.com/ariakit/ariakit/issues/1137
    addGlobalEventListener("mousedown", resetMouseMoving, true);
    addGlobalEventListener("mouseup", resetMouseMoving, true);
    addGlobalEventListener("keydown", resetMouseMoving, true);
    addGlobalEventListener("scroll", resetMouseMoving, true);
    hasInstalledGlobalEventListeners = true;
  }, []);

  const isMouseMoving = useEvent(() => mouseMoving);

  return isMouseMoving;
}

let mouseMoving = false;
let previousScreenX = 0;
let previousScreenY = 0;

function hasMouseMovement(event: ReactMouseEvent | MouseEvent) {
  const movementX = event.movementX || event.screenX - previousScreenX;
  const movementY = event.movementY || event.screenY - previousScreenY;
  previousScreenX = event.screenX;
  previousScreenY = event.screenY;
  return movementX || movementY;
}

function setMouseMoving(event: MouseEvent) {
  if (!hasMouseMovement(event)) return;
  mouseMoving = true;
}

function resetMouseMoving() {
  mouseMoving = false;
}
