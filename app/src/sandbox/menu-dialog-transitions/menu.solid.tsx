import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";

export type MenuProps = {
  children?: JSX.Element;
  label: JSX.Element;
  title?: string;
  animated?: boolean;
  values?: Ariakit.MenuStoreProps["values"];
  setValues?: Ariakit.MenuStoreProps["setValues"];
  open?: Ariakit.MenuStoreProps["open"];
  setOpen?: Ariakit.MenuStoreProps["setOpen"];
  onUnmount?: () => void;
  initialFocus?: Ariakit.MenuProps["initialFocus"];
};

export function Menu(props: MenuProps) {
  const menu = Ariakit.createMenuStore({
    get animated() {
      return props.animated;
    },
    get values() {
      return props.values;
    },
    get setValues() {
      return props.setValues;
    },
    get open() {
      return props.open;
    },
    get setOpen() {
      return props.setOpen;
    },
    setMounted(mounted) {
      if (!mounted) {
        props.onUnmount?.();
      }
    },
  });

  return (
    <>
      <Ariakit.MenuButton store={menu} class="button">
        {props.label}
      </Ariakit.MenuButton>
      <Ariakit.Menu
        store={menu}
        initialFocus={props.initialFocus}
        data-animated={props.animated ? "" : undefined}
        class="menu min-h-min overflow-visible opacity-0 [transform:translate3d(0,-16px,0)] transition-[opacity,transform] data-enter:opacity-100 [&[data-enter]]:[transform:translate3d(0,0,0)]"
      >
        <Ariakit.MenuArrow />
        {props.title && (
          <div role="presentation" class="header">
            <Ariakit.MenuHeading class="heading">
              {props.title}
            </Ariakit.MenuHeading>
            <Ariakit.MenuItem
              class="menu-item"
              render={(attrs) => <Ariakit.MenuDismiss<"div"> {...attrs} />}
            />
          </div>
        )}
        {props.children}
      </Ariakit.Menu>
    </>
  );
}
