/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { cx } from "clava";
import { createContext, merge, omit, useContext } from "solid-js";

const SearchableContext = createContext(false);

export interface MenuProps extends Ariakit.MenuButtonProps<"div"> {
  label?: JSX.Element;
  values?: Ariakit.MenuProviderProps["values"];
  onValuesChange?: Ariakit.MenuProviderProps["setValues"];
  searchValue?: string;
  onSearch?: (value: string) => void;
  combobox?: Ariakit.ComboboxProps["render"];
  trigger?: Ariakit.MenuButtonProps["render"];
}

export function Menu(props: MenuProps) {
  const parent = Ariakit.useMenuContext();
  const searchable =
    props.searchValue != null || !!props.onSearch || !!props.combobox;

  const button = omit(
    props,
    "label",
    "children",
    "values",
    "onValuesChange",
    "searchValue",
    "onSearch",
    "combobox",
    "trigger",
  );

  // Create the menu inside the combobox provider so the stores share focus.
  const Content = () => {
    return (
      <Ariakit.MenuProvider
        showTimeout={100}
        placement={parent ? "right" : "left"}
        values={props.values}
        setValues={props.onValuesChange}
      >
        <Ariakit.MenuButton<"div">
          {...button}
          class={cx(!parent && "button", props.class)}
          render={
            parent
              ? (attrs) => <MenuItem {...attrs} />
              : props.trigger
                ? (attrs) =>
                    props.trigger?.(attrs as JSX.IntrinsicElements["button"])
                : undefined
          }
        >
          <span class="label">{props.label}</span>
          <Ariakit.MenuButtonArrow class="button-arrow" />
        </Ariakit.MenuButton>
        <Ariakit.Menu
          portal
          overlap
          unmountOnHide
          gutter={parent ? -4 : 4}
          class={cx("menu", searchable && "search-menu")}
        >
          <SearchableContext value={searchable}>
            {searchable ? (
              <>
                <div class="combobox-wrapper">
                  <Ariakit.Combobox
                    autoSelect
                    render={props.combobox}
                    class="combobox"
                  />
                </div>
                <Ariakit.ComboboxList class="combobox-list">
                  {props.children}
                </Ariakit.ComboboxList>
              </>
            ) : (
              props.children
            )}
          </SearchableContext>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    );
  };

  if (searchable) {
    return (
      <Ariakit.ComboboxProvider
        resetValueOnHide
        compositeElementInFocusOrder={false}
        value={props.searchValue}
        setValue={props.onSearch}
      >
        <Content />
      </Ariakit.ComboboxProvider>
    );
  }

  return <Content />;
}

export function MenuSeparator(props: Ariakit.MenuSeparatorProps) {
  return <Ariakit.MenuSeparator class="separator" {...props} />;
}

export interface MenuGroupProps extends Ariakit.MenuGroupProps {
  label?: JSX.Element;
}

export function MenuGroup(props: MenuGroupProps) {
  return (
    <Ariakit.MenuGroup class="group" {...omit(props, "label")}>
      {props.label && (
        <Ariakit.MenuGroupLabel class="group-label">
          {props.label}
        </Ariakit.MenuGroupLabel>
      )}
      {props.children}
    </Ariakit.MenuGroup>
  );
}

export interface MenuItemProps extends Omit<
  Ariakit.ComboboxItemProps,
  "store"
> {
  name?: string;
}

export function MenuItem(props: MenuItemProps) {
  const menu = Ariakit.useMenuContext();
  const searchable = useContext(SearchableContext);
  const { name, value } = props;
  const checkable = Ariakit.useStoreState(
    menu,
    (state) => !!name && value != null && state?.values[name] != null,
  );
  const checked = Ariakit.useStoreState(
    menu,
    (state) => !!name && state?.values[name] === value,
  );

  const itemProps = merge(
    { focusOnHover: true, blurOnHoverEnd: false },
    omit(props, "name", "value", "children"),
    {
      get class() {
        return cx("menu-item", props.class);
      },
      get children() {
        return checkable() ? (
          <>
            <span class="label">{props.children}</span>
            <Ariakit.MenuItemCheck checked={checked()} />
            {searchable && (
              // VoiceOver ignores aria-checked on options, so include it in the name.
              <Ariakit.VisuallyHidden>
                {checked() ? " checked" : " not checked"}
              </Ariakit.VisuallyHidden>
            )}
          </>
        ) : (
          props.children
        );
      },
    },
  );

  if (!searchable) {
    if (name != null && value != null) {
      return (
        <Ariakit.MenuItemRadio
          {...itemProps}
          name={name}
          value={value}
          hideOnClick
        />
      );
    }

    return <Ariakit.MenuItem {...itemProps} />;
  }

  return (
    <Ariakit.ComboboxItem
      {...itemProps}
      setValueOnClick={false}
      value={checkable() ? value : undefined}
      selectValueOnClick={() => {
        if (name == null) return false;
        if (value == null) return false;

        // By default, clicking on a ComboboxItem will update the selectedValue
        // state of the combobox. However, since we're sharing state between
        // combobox and menu, we also need to update the menu's values state.
        menu?.setValue(name, value);
        return true;
      }}
      hideOnClick={(event) => {
        // Make sure that clicking on a combobox item that opens a nested
        // menu/dialog does not close the menu.
        const expandable = event.currentTarget.hasAttribute("aria-expanded");
        if (expandable) return false;

        // By default, clicking on a ComboboxItem only closes its own popover.
        // However, since we're in a menu context, we also close all parent
        // menus.
        menu?.hideAll();
        return true;
      }}
    />
  );
}
