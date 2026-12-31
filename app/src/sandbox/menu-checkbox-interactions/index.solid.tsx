import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import {
  popover,
  popoverDescription,
  popoverHeading,
} from "@ariakit/ui/styles/popover";
import { createSignal, flush } from "solid-js";
import { styles } from "../styles.solid.ts";
import { Menu, MenuItemCheckbox } from "./menu.solid.tsx";

function WatchMenu() {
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

const channels = ["Email", "Slack", "Push"];

const defaultValues: Ariakit.MenuStoreProps["defaultValues"] = { channels: [] };

// The first item sets the values of the whole group from its change event. The
// button removes the group from the values, so the items have no value to read.
function ChannelsMenu() {
  const menu = Ariakit.createMenuStore({ defaultValues });

  return (
    <>
      <Ariakit.MenuButton store={menu} class="button">
        Channels
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} class="menu">
        <MenuItemCheckbox
          name="channels"
          value="All"
          onChange={() => menu.setValue("channels", ["All", ...channels])}
        >
          All channels
        </MenuItemCheckbox>
        {channels.map((channel) => (
          <MenuItemCheckbox name="channels" value={channel}>
            {channel}
          </MenuItemCheckbox>
        ))}
      </Ariakit.Menu>
      <button type="button" class="button" onClick={() => menu.setValues({})}>
        Clear channels
      </button>
    </>
  );
}

// The group has a single value instead of an array. The first item sets its own
// value from its change event, the second one renders the page at once, and the
// last one has a value made of two.
function ViewMenu() {
  const [boardChanges, setBoardChanges] = createSignal(0);
  const menu = Ariakit.createMenuStore({ defaultValues: { view: "Board" } });

  return (
    <>
      <Ariakit.MenuButton store={menu} class="button">
        View
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} class="menu">
        <MenuItemCheckbox
          name="view"
          value="List"
          onChange={() => menu.setValue("view", "List")}
        >
          List
        </MenuItemCheckbox>
        <MenuItemCheckbox
          name="view"
          value="Board"
          onChange={() => {
            setBoardChanges((n) => n + 1);
            flush();
          }}
        >
          Board
        </MenuItemCheckbox>
        <MenuItemCheckbox name="view" value={["List", "Board"]}>
          Split
        </MenuItemCheckbox>
      </Ariakit.Menu>
      <output aria-label="Board changes">{boardChanges()}</output>
    </>
  );
}

// The checked state is controlled, and the change event renders it at once. The
// output shows the values of the menu, which must match the checked state.
function ColumnsMenu() {
  const [showStatus, setShowStatus] = createSignal(false);
  const menu = Ariakit.createMenuStore({
    defaultValues: { columns: ["Title"] },
  });
  const values = Ariakit.useStoreState(menu, "values");

  return (
    <>
      <Ariakit.MenuButton store={menu} class="button">
        Columns
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} class="menu">
        <MenuItemCheckbox name="columns" value="Title">
          Title
        </MenuItemCheckbox>
        <MenuItemCheckbox
          name="columns"
          value="Status"
          checked={showStatus()}
          onChange={(event) => {
            const { checked } = event.target;
            setShowStatus(checked);
            flush();
          }}
        >
          Status
        </MenuItemCheckbox>
      </Ariakit.Menu>
      <output aria-label="Visible columns">
        {values().columns.join(", ")}
      </output>
    </>
  );
}

function AlertsMenu() {
  const menu = Ariakit.createMenuStore();
  const [warning, setWarning] = createSignal("");

  return (
    <>
      <Ariakit.MenuButton store={menu} {...styles(button)}>
        Manage alerts
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} {...styles(popover)}>
        <Ariakit.MenuHeading {...styles(popoverHeading)}>
          Account alerts
        </Ariakit.MenuHeading>
        <Ariakit.MenuDescription {...styles(popoverDescription)}>
          Choose which emails to receive
        </Ariakit.MenuDescription>
        <Ariakit.MenuItemCheckbox
          {...styles(option)}
          name="signIn"
          defaultChecked
          onChange={(event) => {
            event.preventDefault();
            setWarning("Sign-in alerts are required");
          }}
        >
          <Ariakit.MenuItemCheck>✓</Ariakit.MenuItemCheck>
          Sign-ins
        </Ariakit.MenuItemCheckbox>
        <Ariakit.MenuItemCheckbox {...styles(option)} name="updates">
          <Ariakit.MenuItemCheck>✓</Ariakit.MenuItemCheck>
          Product updates
        </Ariakit.MenuItemCheckbox>
        <output>{warning()}</output>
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
      <ColumnsMenu />
      <AlertsMenu />
    </>
  );
}
