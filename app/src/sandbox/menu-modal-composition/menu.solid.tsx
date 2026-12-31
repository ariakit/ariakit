import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { Portal } from "@solidjs/web";
import { cx } from "clava";
import {
  createContext,
  createSignal,
  onCleanup,
  Show,
  useContext,
} from "solid-js";

export const MenuContext = createContext<Ariakit.MenuStore | null>(null);
export const ModalContext = createContext(false);

export function MenuItem(props: Ariakit.MenuItemProps) {
  const store = useContext(MenuContext);

  return (
    <Ariakit.MenuItem
      store={store || undefined}
      {...props}
      class={cx(
        "flex min-h-8 cursor-default items-center gap-2 rounded px-3 py-2 outline-none data-active-item:bg-gray-200",
        props.class,
      )}
    />
  );
}

interface MenuProps {
  label: JSX.Element;
  children?: JSX.Element;
  tooltip?: boolean;
}

export function Menu(props: MenuProps) {
  const inModal = useContext(ModalContext);
  const parent = useContext(MenuContext);
  const menu = Ariakit.createMenuStore({ parent });
  const mounted = Ariakit.useStoreState(menu, "mounted");

  return (
    <>
      <Ariakit.MenuButton<"div">
        store={menu}
        class={cx(
          !menu.parent &&
            "inline-flex min-h-10 items-center gap-2 rounded border border-gray-300 bg-white px-4 font-medium text-black",
        )}
        render={
          menu.parent
            ? (attrs) => <MenuItem {...attrs} />
            : props.tooltip
              ? (attrs) => (
                  <Ariakit.TooltipAnchor<"div">
                    {...attrs}
                    render={(anchor) => (
                      <Ariakit.Role.button
                        {...(anchor as Ariakit.RoleProps<"button">)}
                      />
                    )}
                  />
                )
              : undefined
        }
      >
        <span class="flex-1">{props.label}</span>
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      {/* A portal mounted after the parent opens can be recognized as nested
          even when a fill belongs to a different owner. */}
      {mounted() && (
        <Ariakit.PortalContext value={globalThis.document?.body}>
          <Ariakit.Menu
            portal
            modal={!inModal}
            store={menu}
            overflowPadding={16}
            gutter={menu.parent ? 16 : 8}
            shift={menu.parent ? -9 : 0}
            style={{ "z-index": inModal ? 100 : 50 }}
            class="max-h-[calc(100vh-2rem)] min-w-48 overflow-auto rounded-lg border border-gray-300 bg-white p-1 text-black shadow-lg outline-none"
            hideOnHoverOutside={false}
            hideOnEscape={(event) => {
              const disclosure = menu.getState().disclosureElement;
              if (disclosure && event.composedPath().includes(disclosure)) {
                event.stopPropagation();
              }
              return true;
            }}
          >
            <MenuContext value={menu}>{props.children}</MenuContext>
          </Ariakit.Menu>
        </Ariakit.PortalContext>
      )}
    </>
  );
}

// A normal fill renders under the slot's owner. A virtual fill keeps its own
// owner and only borrows the menu store while portalling into the slot.
export function createMenuSlot(bubblesVirtually = false) {
  const [content, setContent] = createSignal<(() => JSX.Element) | undefined>(
    undefined,
    { ownedWrite: true },
  );

  const [target, setTarget] = createSignal<
    | {
        element: HTMLElement;
        menu: Ariakit.MenuStore | undefined;
      }
    | undefined
  >(undefined, { ownedWrite: true });

  const Slot = () => {
    const menu = Ariakit.useMenuContext();
    if (!bubblesVirtually) {
      return <>{content()?.()}</>;
    }
    onCleanup(() => setTarget(undefined));

    return (
      <div
        ref={(element) => {
          setTarget({ element, menu });
        }}
      />
    );
  };

  const Fill = (props: { children?: JSX.Element }) => {
    if (!bubblesVirtually) {
      setContent(() => () => props.children);
      onCleanup(() => setContent(undefined));
      return null;
    }

    return (
      <Show when={target()} keyed>
        {(slot) => (
          <Portal mount={slot.element}>
            <MenuContext value={slot.menu ?? null}>
              {props.children}
            </MenuContext>
          </Portal>
        )}
      </Show>
    );
  };

  return { Slot, Fill };
}
