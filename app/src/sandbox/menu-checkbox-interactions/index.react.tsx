import * as Ariakit from "@ariakit/react";
import { useState } from "react";
import { Menu, MenuItemCheckbox } from "./menu.react.tsx";

function WatchMenu() {
  const [values, setValues] = useState({ watching: ["issues"] });
  return (
    <Menu
      label={values.watching.length ? "Unwatch" : "Watch"}
      values={values}
      onValuesChange={(v: typeof values) => setValues(v)}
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

const channels = ["Email", "Slack", "Push"];

const defaultValues: Ariakit.MenuStoreProps["defaultValues"] = { channels: [] };

// The first item sets the values of the whole group from its change event. The
// button removes the group from the values, so the items have no value to read.
function ChannelsMenu() {
  const menu = Ariakit.useMenuStore({ defaultValues });
  return (
    <>
      <Ariakit.MenuButton store={menu} className="button">
        Channels
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} className="menu">
        <MenuItemCheckbox
          name="channels"
          value="All"
          onChange={() => menu.setValue("channels", ["All", ...channels])}
        >
          All channels
        </MenuItemCheckbox>
        {channels.map((channel) => (
          <MenuItemCheckbox key={channel} name="channels" value={channel}>
            {channel}
          </MenuItemCheckbox>
        ))}
      </Ariakit.Menu>
      <button
        type="button"
        className="button"
        onClick={() => menu.setValues({})}
      >
        Clear channels
      </button>
    </>
  );
}

// The group has a single value instead of an array. The first item sets its own
// value from its change event, and the last one has a value made of two.
function ViewMenu() {
  const menu = Ariakit.useMenuStore({ defaultValues: { view: "Board" } });
  return (
    <>
      <Ariakit.MenuButton store={menu} className="button">
        View
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} className="menu">
        <MenuItemCheckbox
          name="view"
          value="List"
          onChange={() => menu.setValue("view", "List")}
        >
          List
        </MenuItemCheckbox>
        <MenuItemCheckbox name="view" value="Board">
          Board
        </MenuItemCheckbox>
        <MenuItemCheckbox name="view" value={["List", "Board"]}>
          Split
        </MenuItemCheckbox>
      </Ariakit.Menu>
    </>
  );
}

export default function Example() {
  return (
    <>
      <WatchMenu />
      <ChannelsMenu />
      <ViewMenu />
    </>
  );
}
