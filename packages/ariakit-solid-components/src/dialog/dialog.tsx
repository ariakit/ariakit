import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props, RenderProp, WrapInstance } from "@ariakit/solid-utils";
import { getWindow } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createMemo,
  createRenderEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  Show,
} from "solid-js";
import type { DisclosureContentOptions } from "../disclosure/disclosure-content.tsx";
import {
  isHidden,
  useDisclosureContent,
} from "../disclosure/disclosure-content.tsx";
import { useFocusableContainer } from "../focusable/focusable-container.tsx";
import type { FocusableOptions } from "../focusable/focusable.tsx";
import { useFocusable } from "../focusable/focusable.tsx";
import { HeadingLevel } from "../heading/heading-level.tsx";
import type { PortalOptions } from "../portal/portal.tsx";
import { usePortal } from "../portal/portal.tsx";
import { getVisuallyHiddenStyle } from "../visually-hidden/visually-hidden.tsx";
import { DialogBackdrop } from "./dialog-backdrop.tsx";
import {
  createDialogLabel,
  DialogDescriptionContext,
  DialogHeadingContext,
  DialogScopedContextProvider,
  useDialogProviderContext,
} from "./dialog-context.tsx";
import type { DialogStore } from "./dialog-store.ts";
import { createDialogStore } from "./dialog-store.ts";
import { useDialogEscape } from "./utils/use-dialog-escape.ts";
import { useDialogFocus } from "./utils/use-dialog-focus.ts";
import { useDialogTree } from "./utils/use-dialog-tree.ts";
import { useHideOnInteractOutside } from "./utils/use-hide-on-interact-outside.ts";
import {
  NestedDialogsContext,
  useNestedDialogs,
} from "./utils/use-nested-dialogs.tsx";
import { usePreventBodyScroll } from "./utils/use-prevent-body-scroll.ts";

const TagName = "div";
type TagName = typeof TagName;

function createContentStore(props: DialogProps) {
  const context = useDialogProviderContext();
  let handlingHide = false;

  const dispatchClose = () => {
    const dialog = store.getState().contentElement;
    if (!dialog) return true;

    const event = new (getWindow(dialog).Event)("close", { cancelable: true });
    if (props.onClose) {
      dialog.addEventListener("close", props.onClose, { once: true });
    }
    return dialog.dispatchEvent(event);
  };

  const store = createDialogStore({
    get store() {
      return props.store ?? context;
    },
    get open() {
      return props.open;
    },
    setOpen(open) {
      // A direct state change skips the request handler. Revert a canceled
      // change without dispatching another event on controlled prop updates.
      if (open) return;
      if (handlingHide) return;
      if (dispatchClose()) return;
      store.setOpen(true);
    },
  });

  onCleanup(
    store.unstable_onHideRequest((hide) => {
      // A request is cancelable before any store in the chain changes.
      if (handlingHide) return;
      handlingHide = true;
      try {
        if (dispatchClose()) {
          hide();
        }
      } finally {
        handlingHide = false;
      }
    }),
  );

  return store;
}

function useHiddenDismiss(content: () => HTMLElement | null) {
  const [needed, setNeeded] = createSignal(false, { ownedWrite: true });

  createRenderEffect(content, (dialog) => {
    if (!dialog) return;

    const update = () => {
      // A nested popup's dismiss button closes a different dialog.
      const buttons = dialog.querySelectorAll("[data-dialog-dismiss]");
      setNeeded(
        !Array.from(buttons).some(
          (button) => button.closest("[data-dialog]") === dialog,
        ),
      );
    };

    update();
    const observer = new (getWindow(dialog).MutationObserver)(update);
    observer.observe(dialog, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      setNeeded(false);
    };
  });

  return needed;
}

/** Returns live props and a lazy wrapper for a modal or non-modal dialog. */
export function useDialog<T extends ValidComponent = TagName>(
  props?: DialogProps<T>,
): Props<T>;
export function useDialog(props: DialogProps = {}) {
  return useDialogContent(props, createContentStore(props));
}

function useDialogContent(props: DialogProps, store: DialogStore) {
  const fallback = createUniqueId();
  const id = () => props.id || fallback;
  const modal = () => props.modal !== false;
  const portal = () => props.portal ?? modal();
  const defaultModalPortal = () => modal() && portal() && !props.portalElement;
  const backdrop = () => props.backdrop ?? modal();
  const [portalNode, setPortalNode] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });
  const [backdropNode, setBackdropNode] = createSignal<HTMLDivElement | null>(
    null,
    { ownedWrite: true },
  );
  const [dismissNode, setDismissNode] = createSignal<HTMLButtonElement | null>(
    null,
    { ownedWrite: true },
  );
  const [headingId, registerHeading] = createDialogLabel();
  const [descriptionId, registerDescription] = createDialogLabel();
  const [autoFocus, setAutoFocus] = createSignal(false, { ownedWrite: true });
  const open = useStoreState(store, "open");
  const mounted = useStoreState(store, "mounted");
  const preserveTabOrder = () =>
    !!props.preserveTabOrder && !modal() && mounted();
  const element = useStoreState(store, "contentElement");

  const content = createMemo(() => {
    const node = element();
    if (!node) return null;
    if (node.hasAttribute("data-portal-placeholder")) return null;
    if (portal() && !portalNode()?.contains(node)) return null;
    return node;
  });

  const active = createMemo(() => (open() ? content() : null));
  const needsDismiss = useHiddenDismiss(() => (modal() ? active() : null));
  const nested = useNestedDialogs(active);
  const interaction = { focused: false, interactedOutside: false };
  useDialogFocus(
    store,
    props,
    open,
    content,
    interaction,
    () => portal() && preserveTabOrder(),
    setAutoFocus,
  );
  useHideOnInteractOutside(store, active, props, interaction);

  const ref = useDialogTree({
    store,
    props,
    id,
    open,
    modal,
    defaultModalPortal,
    content: active,
    portal: portalNode,
    backdrop: backdropNode,
    hiddenDismiss: dismissNode,
    nested: nested.dialogs,
  });

  const onKeyDown = useDialogEscape(store, ref, props);
  usePreventBodyScroll(() => {
    if (!(props.preventBodyScroll ?? modal())) return null;
    if (isHidden(mounted(), props.hidden, props.alwaysVisible)) return null;
    return content();
  }, id);

  createRenderEffect(
    () => (mounted() ? content() : null),
    (node) => {
      if (!node) return;
      const win = getWindow(node);
      const viewport = win.visualViewport ?? win;

      const update = () => {
        const height = win.visualViewport?.height ?? win.innerHeight;
        node.style.setProperty("--dialog-viewport-height", `${height}px`);
      };

      update();
      viewport.addEventListener("resize", update);
      return () => viewport.removeEventListener("resize", update);
    },
  );

  const wrapInstance: WrapInstance = (render) => (
    <DialogScopedContextProvider value={store}>
      <DialogHeadingContext value={registerHeading}>
        <DialogDescriptionContext value={registerDescription}>
          <Show when={!!backdrop()}>
            <DialogBackdrop
              store={store}
              dialog={content()}
              dialogId={id()}
              backdrop={backdrop()}
              onElementChange={(node) => {
                setBackdropNode(node);

                return () =>
                  setBackdropNode((current) =>
                    current === node ? null : current,
                  );
              }}
              hidden={props.hidden}
              alwaysVisible={props.alwaysVisible}
            />
          </Show>
          <Show when={needsDismiss()}>
            {(_) => {
              let button: HTMLButtonElement;

              onCleanup(() =>
                setDismissNode((current) =>
                  current === button ? null : current,
                ),
              );

              return (
                <button
                  ref={(node) => {
                    button = node;
                    setDismissNode(node);
                  }}
                  type="button"
                  tabindex={-1}
                  data-dialog-hidden-dismiss={id()}
                  style={getVisuallyHiddenStyle()}
                  onClick={store.hide}
                >
                  Dismiss popup
                </button>
              );
            }}
          </Show>
          <HeadingLevel level={modal() ? 1 : undefined}>
            <NestedDialogsContext value={nested.register}>
              {props.wrapInstance ? props.wrapInstance(render) : render()}
            </NestedDialogsContext>
          </HeadingLevel>
        </DialogDescriptionContext>
      </DialogHeadingContext>
    </DialogScopedContextProvider>
  );

  const rest = omit(
    props,
    "store",
    "open",
    "onClose",
    "modal",
    "backdrop",
    "hideOnEscape",
    "hideOnInteractOutside",
    "getPersistentElements",
    "preventBodyScroll",
    "autoFocusOnShow",
    "autoFocusOnHide",
    "initialFocus",
    "finalFocus",
    "unstable_treeSnapshotKey",
    "unstable_wrapperElement",
  );

  const container = useFocusableContainer(
    merge(rest, {
      get id() {
        return id();
      },
      get role() {
        return props.role ?? ("dialog" as const);
      },
      get "data-dialog"() {
        return props["data-dialog"] ?? "";
      },
      get "data-dialog-portal"() {
        return defaultModalPortal() ? portalNode()?.id : undefined;
      },
      get tabindex() {
        return props.tabindex ?? (props.focusable !== false ? -1 : undefined);
      },
      get "aria-labelledby"() {
        return (
          props["aria-labelledby"] ??
          (props["aria-label"] != null ? undefined : headingId())
        );
      },
      get "aria-describedby"() {
        return props["aria-describedby"] ?? descriptionId();
      },
      get autoFocusOnShow() {
        return autoFocus();
      },
      onKeyDown,
      wrapInstance,
    }),
  );

  const focusable = useFocusable(container);
  const portalled = usePortal(
    merge(focusable, {
      get portal() {
        return portal();
      },
      get preserveTabOrder() {
        return preserveTabOrder();
      },
      get portalRef() {
        const ref = props.portalRef;

        return (node: HTMLElement | null) => {
          setPortalNode(node);
          if (typeof ref === "function") {
            const cleanup = ref(node);
            if (typeof cleanup === "function") {
              return () => {
                setPortalNode(null);
                cleanup();
              };
            }
          } else if (ref) {
            ref.current = node;
          }

          return undefined;
        };
      },
      unstable_getContextElement() {
        const requested = props.unstable_getContextElement?.();
        if (requested?.isConnected) {
          return requested;
        }
        return store.getState().disclosureElement;
      },
    }),
  );

  // Keep the disclosure's ref cleanup outside the portal. When the dialog
  // moves, the old portal can dispose after the new node has been attached.
  return useDisclosureContent(
    merge(portalled, {
      store,
      get unstable_otherElement() {
        return backdropNode();
      },
    }),
  );
}

/**
 * Keeps composed content mounted until its store finishes the exit transition.
 */
export function createDialogComponent<T extends DialogOptions>(
  Component: (props: T) => JSX.Element,
  useProviderContext = useDialogProviderContext,
) {
  const DialogComponent = (props: T) => {
    const context = useProviderContext();
    const mounted = useStoreState(() => props.store ?? context, "mounted");

    return (
      <Show when={!props.unmountOnHide || mounted() || props.open}>
        <Component {...props} />
      </Show>
    );
  };

  return DialogComponent;
}

function DialogContent(props: { options: DialogProps; store: DialogStore }) {
  return createInstance(TagName, useDialogContent(props.options, props.store));
}

/**
 * Renders a dialog in a portal by default, with optional controlled visibility.
 */
export function Dialog<T extends ValidComponent = TagName>(
  props: DialogProps<T>,
) {
  const options = props as DialogProps;
  // Keep the store outside the mount gate so a standalone controlled dialog can
  // finish its exit transition even after the open prop becomes false.
  const store = createContentStore(options);
  const mounted = useStoreState(store, "mounted");

  return (
    <Show when={!options.unmountOnHide || mounted()}>
      <DialogContent options={options} store={store} />
    </Show>
  );
}

type FocusTarget =
  | HTMLElement
  | null
  | { current: HTMLElement | null }
  | (() => HTMLElement | null | undefined);

export interface DialogOptions<T extends ValidComponent = TagName>
  extends FocusableOptions<T>, PortalOptions<T>, DisclosureContentOptions<T> {
  /** Defaults to the nearest provider or a local store. */
  store?: DialogStore;
  /** Controls dialog visibility. */
  open?: boolean;
  /** Cancel the close request with event.preventDefault(). */
  onClose?: (event: Event) => void;
  /** Disable the outside tree and reset the heading level. Defaults to true. */
  modal?: boolean;
  /** Render a fixed backdrop or supply a custom renderer. Defaults to modal. */
  backdrop?: boolean | RenderProp<"div">;
  /** Close on an unhandled Escape key press. Defaults to true. */
  hideOnEscape?: BooleanOrCallback<KeyboardEvent>;
  /** Close on focus or pointer interaction outside. Defaults to true. */
  hideOnInteractOutside?: BooleanOrCallback<Event>;
  /** Elements outside the dialog that should remain interactive. */
  getPersistentElements?: () => Iterable<Element>;
  /** Lock document scrolling while visible. Defaults to modal. */
  preventBodyScroll?: boolean;
  /** Move focus into the dialog when it opens. Defaults to true. */
  autoFocusOnShow?: BooleanOrCallback<HTMLElement | null>;
  /** Restore focus to the opener on close. Defaults to true. */
  autoFocusOnHide?: BooleanOrCallback<HTMLElement | null>;
  /** Preferred focus target when the dialog opens. */
  initialFocus?: FocusTarget;
  /** Preferred focus target when the dialog closes. */
  finalFocus?: FocusTarget;
  /** @private Rebuild the tree snapshot when this value changes. */
  unstable_treeSnapshotKey?: unknown;
  /** @private Include a positioning wrapper in other dialogs' snapshots. */
  unstable_wrapperElement?: Element | null;
}

export type DialogProps<T extends ValidComponent = TagName> = Props<
  T,
  DialogOptions<T>
>;
