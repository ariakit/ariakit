import * as ak from "@ariakit/solid";
import { floatingFrame } from "@ariakit/ui/styles/floating-frame";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import type { JSX } from "@solidjs/web";
import type { Component } from "solid-js";
import { createSignal, Loading } from "solid-js";
import { styles } from "../styles.solid.ts";

export function ReportActions() {
  return (
    <>
      <ak.MenuItem {...styles(option)}>Share</ak.MenuItem>
      <ak.MenuItem {...styles(option)}>Duplicate</ak.MenuItem>
    </>
  );
}

interface ReportGroupProps {
  // The tests pass a component that loads its code later.
  Actions?: Component;
}

export function ReportGroup(props: ReportGroupProps) {
  const Actions = props.Actions ?? ReportActions;

  return (
    <ak.MenuGroup aria-label="This report">
      <Loading fallback="Loading">
        <Actions />
      </Loading>
    </ak.MenuGroup>
  );
}

interface ReportMenuProps {
  label: string;
  openOnLoad?: boolean;
  autoFocusOnShow?: boolean;
  children?: JSX.Element;
}

export function ReportMenu(props: ReportMenuProps) {
  const [open, setOpen] = createSignal(props.openOnLoad);

  return (
    <ak.MenuProvider>
      <ak.MenuButton {...styles(popoverDisclosure)}>
        {props.label}
      </ak.MenuButton>
      <ak.Menu
        {...styles(popover, { class: "text-sm" })}
        open={open()}
        onClose={() => setOpen(undefined)}
        autoFocusOnShow={props.autoFocusOnShow}
      >
        {props.children}
      </ak.Menu>
    </ak.MenuProvider>
  );
}

interface ReportMenuListProps {
  label: string;
  children?: JSX.Element;
}

export function ReportMenuList(props: ReportMenuListProps) {
  return (
    <ak.MenuProvider>
      <div>
        <ak.MenuButton {...styles(popoverDisclosure)}>
          {props.label}
        </ak.MenuButton>
        <ak.MenuList {...styles(floatingFrame, { class: "mt-2 text-sm" })}>
          {props.children}
        </ak.MenuList>
      </div>
    </ak.MenuProvider>
  );
}

// The menus don't use a portal, so their items are in the HTML from the server,
// also while the menus are closed. A menu can open before the code of its items
// loads. The items from the server must stay then.
export default function Example() {
  return (
    <div class="flex items-start gap-24 p-20">
      <ReportMenu label="Sales">
        <ReportGroup />
      </ReportMenu>
      <ReportMenu label="Traffic" openOnLoad autoFocusOnShow={false}>
        <ReportGroup />
      </ReportMenu>
      <ReportMenuList label="Costs">
        <ReportGroup />
      </ReportMenuList>
    </div>
  );
}
