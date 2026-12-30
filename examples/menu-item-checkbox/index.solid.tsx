import { createSignal } from "solid-js";
import { Menu, MenuItemCheckbox } from "./menu.solid.tsx";
import "./style.css";

export default function Example() {
  const [values, setValues] = createSignal({ watching: ["issues"] });
  return (
    <Menu
      label={values().watching.length ? "Unwatch" : "Watch"}
      values={values()}
      onValuesChange={setValues}
    >
      <MenuItemCheckbox name="watching" value="issues">
        Issues
      </MenuItemCheckbox>
      <MenuItemCheckbox name="watching" value="pull-requests">
        Pull requests
      </MenuItemCheckbox>
      <MenuItemCheckbox name="watching" value="releases">
        Releases
      </MenuItemCheckbox>
      <MenuItemCheckbox name="watching" value="discussions">
        Discussions
      </MenuItemCheckbox>
      <MenuItemCheckbox name="watching" value="security-alerts">
        Security alerts
      </MenuItemCheckbox>
    </Menu>
  );
}
