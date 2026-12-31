import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { animate, stagger } from "motion";
import { createEffect, createSignal } from "solid-js";

export interface MenuProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  label: JSX.Element;
  children?: JSX.Element;
}

export function Menu(props: MenuProps) {
  const menu = Ariakit.createMenuStore({
    get open() {
      return props.open;
    },
    setOpen: props.setOpen,
    animated: 550,
  });

  const currentPlacement = Ariakit.useStoreState(menu, "currentPlacement");
  const mounted = Ariakit.useStoreState(menu, "mounted");
  const [element, setElement] = createSignal<HTMLDivElement | null>(null);

  createEffect(
    () => ({ node: element(), open: props.open }),
    ({ node, open }) => {
      if (!node) return;
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      const popup = animate(
        node,
        { scale: reduced || open ? 1 : 0 },
        open
          ? { type: "spring", duration: reduced ? 0 : 0.4 }
          : { duration: reduced ? 0 : 0.25, delay: reduced ? 0 : 0.15 },
      );

      const items = animate(
        node.querySelectorAll<HTMLElement>(".menu-item"),
        { x: reduced || open ? 0 : -16, opacity: open ? 1 : 0 },
        {
          duration: 0.2,
          delay: open && !reduced ? stagger(0.05, { startDelay: 0.2 }) : 0,
        },
      );

      let cancelled = false;
      void Promise.all([popup, items]).then(() => {
        if (!cancelled) {
          menu.stopAnimation();
        }
      });

      return () => {
        cancelled = true;
        popup.stop();
        items.stop();
      };
    },
  );

  return (
    <>
      <Ariakit.MenuButton store={menu} class="button">
        {props.label}
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      {mounted() && (
        <Ariakit.Menu
          store={menu}
          ref={setElement}
          alwaysVisible
          class="menu"
          inert={!props.open}
          data-placement={currentPlacement()}
          style={{ transform: "scale(0)" }}
        >
          <Ariakit.MenuArrow class="menu-arrow" />
          {props.children}
        </Ariakit.Menu>
      )}
    </>
  );
}

export function MenuItem(props: Ariakit.MenuItemProps) {
  return (
    <Ariakit.MenuItem
      {...props}
      class="menu-item"
      style={{ opacity: 0, transform: "translateX(-16px)" }}
    />
  );
}
