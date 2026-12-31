import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type {
  HTMLProps,
  Options,
  Props,
  WrapInstance,
} from "@ariakit/solid-utils";
import {
  contains,
  getDocument,
  getWindow,
  isFocusEventOutside,
  disableFocusIn,
  getNextTabbable,
  getPreviousTabbable,
  restoreFocusIn,
} from "@ariakit/utils";
import { isServer, Portal as SolidPortal } from "@solidjs/web";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createMemo,
  createSignal,
  isHydrating,
  merge,
  omit,
  onCleanup,
  Show,
  untrack,
  useContext,
} from "solid-js";
import { FocusTrap } from "../focus-trap/focus-trap.tsx";
import { PortalContext } from "./portal-context.tsx";

const TagName = "div";
type TagName = typeof TagName;

// Returns the best root element for appending portal nodes. By default, it's
// the parent portal node, or document.body when there's no parent portal. When
// an element is in fullscreen mode, portals must be appended inside the
// fullscreen element instead so they remain visible.
function getRootElement(
  element: Element | null | undefined,
  parentPortalNode: HTMLElement | null,
) {
  // During hydration a placeholder can still belong to a template's inert
  // document, which has no body. Use the live window's document in that case.
  const { document: doc, HTMLElement: HTMLElementClass } = getWindow(element);
  const rootElement = parentPortalNode || doc.body;
  const { fullscreenElement } = doc;
  if (!HTMLElementClass) {
    return rootElement;
  }
  if (!(fullscreenElement instanceof HTMLElementClass)) {
    return rootElement;
  }

  // When the fullscreen element contains the root, such as when the page itself
  // is in fullscreen, portals in the root are already visible, so they stay
  // there.
  if (contains(fullscreenElement, rootElement)) {
    return rootElement;
  }

  // A nested portal node stays in its parent portal node, unless the fullscreen
  // element is inside the parent. The parent can't move into its own
  // descendant, so the nested portal node must be inside the fullscreen element
  // to remain visible.
  if (parentPortalNode && !contains(parentPortalNode, fullscreenElement)) {
    return parentPortalNode;
  }
  return fullscreenElement;
}

interface GetPortalContextElementParams {
  portalElement: PortalOptions["portalElement"];
  getContextElement: PortalOptions["unstable_getContextElement"];
}

// Returns the element from which the portal node gets its document instead of a
// placeholder element in place, or null when the portal needs the placeholder.
function getPortalContextElement({
  portalElement,
  getContextElement,
}: GetPortalContextElementParams) {
  // A portalElement callback receives the placeholder.
  if (typeof portalElement === "function") return null;
  const element = getContextElement?.();
  if (!element?.isConnected) return null;

  // A Solid tree can render parts of it into other documents, such as a
  // same-origin iframe or a popup window. An element in one of them can be away
  // from the place of the portal in the Solid tree, so only the placeholder can
  // tell then.
  if (getDocument(element) !== getDocument()) return null;
  return element;
}

function getPortalElement(
  element: HTMLElement,
  portalElement: PortalOptions["portalElement"],
) {
  if (!portalElement) {
    return getDocument(element).createElement("div");
  }
  if (typeof portalElement === "function") {
    return portalElement(element);
  }

  return portalElement;
}

// Moves the portal node to the root element when the fullscreen state changes
// so it stays visible. Returns a function that stops following it.
function followFullscreen(
  portalNode: HTMLElement,
  parentPortalNode: HTMLElement | null,
) {
  const doc = getDocument(portalNode);

  const onFullscreenChange = () => {
    const rootElement = getRootElement(portalNode, parentPortalNode);
    if (portalNode.parentElement === rootElement) return;

    // The fullscreen element is inside this portal node, so the node is already
    // visible, and a node can't be appended to its own descendant.
    if (contains(portalNode, rootElement)) return;
    rootElement.appendChild(portalNode);
  };

  doc.addEventListener("fullscreenchange", onFullscreenChange);

  return () => {
    doc.removeEventListener("fullscreenchange", onFullscreenChange);
  };
}

function getRandomId() {
  return `id-${Math.random().toString(36).slice(2, 8)}`;
}

// Focus moving between documents has a null relatedTarget. Keep track of the
// element that had focus in this document when its window lost focus.
function keepTabOrder(portalNode: HTMLElement) {
  let blurredActiveElement: Element | null = null;

  const isFocusOutside = (event: FocusEvent) => {
    return isFocusEventOutside(
      {
        currentTarget: event.currentTarget,
        relatedTarget: event.relatedTarget ?? blurredActiveElement,
      },
      portalNode,
    );
  };

  const doc = getDocument(portalNode);
  const win = getWindow(portalNode);
  let raf = 0;
  let clearBlurredRaf = 0;
  const isInPortal = (element: Element | null) =>
    !!element && contains(portalNode, element);

  const onFocus = (event: FocusEvent) => {
    if (!isFocusOutside(event)) {
      return;
    }

    const focusing = event.type === "focusin";
    cancelAnimationFrame(raf);
    if (focusing) {
      return restoreFocusIn(portalNode);
    }

    // Wait for the next frame to allow tabindex changes after the focus event.
    raf = requestAnimationFrame(() => {
      disableFocusIn(portalNode, true);
    });
  };

  // Chrome fires no focus events on an iframe element when focus moves into or
  // out of its document, but the window blurs and focuses.
  const onWindowBlur = () => {
    cancelAnimationFrame(clearBlurredRaf);
    const activeElement = doc.activeElement;
    blurredActiveElement = activeElement;

    // Focus moved into an iframe in the portal, either from a portal element or
    // with the pointer after the tab stops were disabled.
    if (!isInPortal(activeElement)) return;
    cancelAnimationFrame(raf);
    restoreFocusIn(portalNode);
  };

  const onWindowFocus = () => {
    // The focus events that bring focus back to this document run in the same
    // task as this one. Forget the element after them so that later focus
    // events with a null relatedTarget don't use it.
    clearBlurredRaf = requestAnimationFrame(() => {
      const previous = blurredActiveElement;
      blurredActiveElement = null;

      // Focus that leaves an iframe in the portal for an element outside it,
      // such as with a click, fires no focusout event in the portal.
      if (!isInPortal(previous)) return;
      if (isInPortal(doc.activeElement)) return;
      disableFocusIn(portalNode, true);
    });
  };

  // Restore tab stops in capture before the inner traps handle focusin. Native
  // focus would run too early on reentry after a frame outside.
  portalNode.addEventListener("focusin", onFocus, true);
  portalNode.addEventListener("focusout", onFocus, true);
  win.addEventListener("blur", onWindowBlur);
  win.addEventListener("focus", onWindowFocus);

  const cleanup = () => {
    cancelAnimationFrame(raf);
    cancelAnimationFrame(clearBlurredRaf);
    blurredActiveElement = null;
    portalNode.removeEventListener("focusin", onFocus, true);
    portalNode.removeEventListener("focusout", onFocus, true);
    win.removeEventListener("blur", onWindowBlur);
    win.removeEventListener("focus", onWindowFocus);
  };

  return { isFocusOutside, cleanup };
}

function Anchor(props: { anchor: Element; children: JSX.Element }) {
  const node = getDocument(props.anchor).createElement("span");
  node.style.position = "fixed";

  createEffect(
    () => props.anchor,
    (anchor) => {
      anchor.insertAdjacentElement("afterend", node);
      return () => node.remove();
    },
  );

  return <SolidPortal mount={node}>{props.children}</SolidPortal>;
}

function PortalContent(props: {
  node: HTMLElement;
  getElement: () => HTMLElement | undefined;
  id: PortalProps["id"];
  preserveTabOrder?: boolean;
  anchor?: Element | null;
  children: JSX.Element;
}) {
  let outerBefore: HTMLSpanElement | undefined;
  let innerBefore: HTMLSpanElement | undefined;
  let innerAfter: HTMLSpanElement | undefined;
  let outerAfter: HTMLSpanElement | undefined;
  let isFocusOutside = (event: FocusEvent) =>
    isFocusEventOutside(event, props.node);
  let frame = 0;
  let disposed = false;

  createEffect(
    () => props.preserveTabOrder,
    (enabled) => {
      if (!enabled) return;
      const order = keepTabOrder(props.node);
      isFocusOutside = order.isFocusOutside;

      return () => {
        cancelAnimationFrame(frame);
        order.cleanup();

        // Closed popovers restore their tab stops on reentry. A visible portal
        // that opts out of tab management needs its controls back immediately.
        if (!props.getElement()?.hidden) {
          restoreFocusIn(props.node);
        }
      };
    },
  );

  onCleanup(() => {
    disposed = true;
  });

  const queueFocus = (element?: HTMLElement | null) => {
    queueMicrotask(() => {
      if (!disposed && props.preserveTabOrder) {
        element?.focus();
      }
    });
  };

  const outerTraps = () => (
    <>
      <FocusTrap
        ref={(node) => {
          outerBefore = node;
        }}
        data-focus-trap={props.id}
        class="__focus-trap-outer-before"
        onFocusIn={(event) => {
          // Coming from the other outer trap means the portal is empty.
          const fromOuter = event.relatedTarget === outerAfter;
          queueFocus(
            !fromOuter && isFocusOutside(event)
              ? innerBefore
              : getPreviousTabbable(),
          );
        }}
      />
      <span aria-owns={props.node.id} style={{ position: "fixed" }} />
      <FocusTrap
        ref={(node) => {
          outerAfter = node;
        }}
        data-focus-trap={props.id}
        class="__focus-trap-outer-after"
        onFocusOut={() => cancelAnimationFrame(frame)}
        onFocusIn={(event) => {
          if (isFocusOutside(event)) {
            return queueFocus(innerAfter);
          }

          const nextTabbable = getNextTabbable();
          // At the end of the document, wait for the portal's own tab stops to
          // be disabled before looking for the next one.
          if (nextTabbable === innerBefore) {
            frame = requestAnimationFrame(() => getNextTabbable()?.focus());
            return;
          }

          queueFocus(nextTabbable);
        }}
      />
    </>
  );

  return (
    <>
      <Show when={props.preserveTabOrder}>
        <Show when={props.anchor} keyed fallback={outerTraps()}>
          {(anchor) => <Anchor anchor={anchor}>{outerTraps()}</Anchor>}
        </Show>
      </Show>
      <SolidPortal mount={props.node}>
        {props.preserveTabOrder && (
          <FocusTrap
            ref={(node) => {
              innerBefore = node;
            }}
            data-focus-trap={props.id}
            class="__focus-trap-inner-before"
            onFocusIn={(event) => {
              queueFocus(
                isFocusOutside(event) ? getNextTabbable() : outerBefore,
              );
            }}
          />
        )}
        <PortalContext value={props.node}>{props.children}</PortalContext>
        {props.preserveTabOrder && (
          <FocusTrap
            ref={(node) => {
              innerAfter = node;
            }}
            data-focus-trap={props.id}
            class="__focus-trap-inner-after"
            onFocusIn={(event) => {
              queueFocus(
                isFocusOutside(event) ? getPreviousTabbable() : outerAfter,
              );
            }}
          />
        )}
      </SolidPortal>
    </>
  );
}

/** Returns props for rendering an element in a portal. */
export function usePortal<T extends ValidComponent = TagName>(
  props?: PortalProps<T>,
): HTMLProps<T, PortalOptions<T>>;
export function usePortal(props: PortalProps = {}) {
  const context = useContext(PortalContext);
  const enabled = createMemo(() => props.portal !== false);
  const portalElement = createMemo(() => props.portalElement);
  const portalRef = createMemo(() => props.portalRef);
  const [portalNode, setPortalNode] = createSignal<HTMLElement | null>(null);
  let element: HTMLElement | undefined;
  const ref = createMergedRef<HTMLDivElement>(props, (node) => {
    element = node;
  });

  const contextElement = createMemo(() => {
    if (isServer) return null;
    if (isHydrating()) return null;
    if (!enabled()) return null;
    if (portalNode()) return null;

    return getPortalContextElement({
      portalElement: portalElement(),
      getContextElement: props.unstable_getContextElement,
    });
  });

  // Keep callback changes independent of node creation so an inline ref can
  // change without moving the focused element or resetting form state.
  let attached:
    | { node: HTMLElement; ref: PortalOptions["portalRef"]; detach: () => void }
    | undefined;

  const attach = (node: HTMLElement, ref: PortalOptions["portalRef"]) => {
    const cleanup = typeof ref === "function" ? ref(node) : undefined;
    if (ref && typeof ref !== "function") {
      ref.current = node;
    }
    attached = {
      node,
      ref,
      detach() {
        if (typeof cleanup === "function") {
          cleanup();
        } else if (typeof ref === "function") {
          ref(null);
        } else if (ref) {
          ref.current = null;
        }

        attached = undefined;
      },
    };
  };

  createEffect(
    () => enabled() && { target: portalElement() },
    (options) => {
      const origin = element || untrack(contextElement);
      const node =
        options && origin && getPortalElement(origin, options.target);
      if (!node || !origin || !options) {
        setPortalNode(null);
        return;
      }

      const connected = node.isConnected;
      if (!connected) {
        getRootElement(origin, context).appendChild(node);
      }
      if (!node.id) {
        const id = element ? element.id : untrack(() => props.id);
        node.id = id ? `portal/${id}` : getRandomId();
      }

      setPortalNode(node);
      attach(node, untrack(portalRef));
      const stop = options.target ? undefined : followFullscreen(node, context);

      return () => {
        stop?.();
        // Ref cleanups must see the node while it is still connected.
        attached?.detach();
        if (!connected) {
          node.remove();
        }
      };
    },
  );

  createEffect(portalRef, (ref) => {
    if (!attached) return;
    if (attached.ref === ref) return;

    const { node } = attached;
    attached.detach();
    attach(node, ref);
  });

  const wrapInstance: WrapInstance = (render) => {
    const content = () =>
      props.wrapInstance ? props.wrapInstance(render) : render();

    return (
      <Show when={enabled()} fallback={content()}>
        <Show
          when={portalNode()}
          keyed
          fallback={
            !contextElement() && (
              <span
                ref={ref() as JSX.Ref<HTMLSpanElement>}
                id={props.id}
                data-portal-placeholder=""
                style={{ position: "fixed" }}
                hidden
              />
            )
          }
        >
          {(node) => (
            <PortalContent
              node={node}
              getElement={() => element}
              id={props.id}
              preserveTabOrder={props.preserveTabOrder}
              anchor={props.preserveTabOrderAnchor}
            >
              {content()}
            </PortalContent>
          )}
        </Show>
      </Show>
    );
  };

  return merge(
    omit(
      props,
      "portal",
      "portalElement",
      "portalRef",
      "preserveTabOrder",
      "preserveTabOrderAnchor",
      "unstable_getContextElement",
    ),
    {
      get ref() {
        return ref();
      },
      wrapInstance,
    },
  );
}

/**
 * Renders an element in a portal, optionally preserving its original tab order.
 */
export function Portal(props: PortalProps) {
  return createInstance(TagName, usePortal(props));
}

export interface PortalOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Preserve the tab order at the original location. Defaults to false. */
  preserveTabOrder?: boolean;
  /** Preserve the tab order immediately after this element instead. */
  preserveTabOrderAnchor?: Element | null;
  /**
   * Receives the portal container. On detach, a returned cleanup runs while the
   * node is connected, otherwise the callback receives null.
   */
  portalRef?:
    | ((node: HTMLElement | null) => unknown)
    | { current: HTMLElement | null };
  /** Render in a portal. Defaults to true. */
  portal?: boolean;
  /** An existing container or a callback that receives the placeholder. */
  portalElement?:
    | HTMLElement
    | null
    | ((element: HTMLElement) => HTMLElement | null);
  /**
   * Read the document from a connected element to avoid a placeholder.
   * @deprecated
   * @private
   */
  unstable_getContextElement?: () => HTMLElement | null | undefined;
}

export type PortalProps<T extends ValidComponent = TagName> = Props<
  T,
  PortalOptions<T>
>;
