import * as ak from "@ariakit/react";
import { floatingFrame } from "@ariakit/ui/styles/floating-frame";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { Suspense, useState } from "react";
import type { ComponentType, ReactNode } from "react";

export function ReportActions() {
  return (
    <>
      <ak.MenuItem {...option.jsx()}>Share</ak.MenuItem>
      <ak.MenuItem {...option.jsx()}>Duplicate</ak.MenuItem>
    </>
  );
}

interface ReportGroupProps {
  // The tests pass a component that loads its code later.
  Actions?: ComponentType;
}

// With React 19, a Suspense boundary keeps its content either way when it's a
// direct child of the menu, or when the menu opens on load and the group has a
// MenuGroupLabel. So the boundary is inside a group with an aria-label.
export function ReportGroup({ Actions = ReportActions }: ReportGroupProps) {
  return (
    <ak.MenuGroup aria-label="This report">
      <Suspense fallback="Loading">
        <Actions />
      </Suspense>
    </ak.MenuGroup>
  );
}

interface ReportMenuProps {
  label: string;
  openOnLoad?: boolean;
  autoFocusOnShow?: boolean;
  children?: ReactNode;
}

export function ReportMenu({
  label,
  openOnLoad,
  autoFocusOnShow,
  children,
}: ReportMenuProps) {
  const [open, setOpen] = useState(openOnLoad);
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...popoverDisclosure.jsx()}>{label}</ak.MenuButton>
      <ak.Menu
        // TODO: Remove alwaysVisible and the hidden class once
        // https://github.com/ariakit/ariakit/issues/9028 is fixed.
        alwaysVisible
        {...popover.jsx({
          className:
            "text-sm not-data-open:not-data-enter:not-data-leave:hidden",
        })}
        open={open}
        onClose={() => setOpen(undefined)}
        autoFocusOnShow={autoFocusOnShow}
      >
        {children}
      </ak.Menu>
    </ak.MenuProvider>
  );
}

interface ReportMenuListProps {
  label: string;
  children?: ReactNode;
}

export function ReportMenuList({ label, children }: ReportMenuListProps) {
  return (
    <ak.MenuProvider>
      <div>
        <ak.MenuButton {...popoverDisclosure.jsx({ className: "peer" })}>
          {label}
        </ak.MenuButton>
        <ak.MenuList
          // TODO: Remove alwaysVisible and the hidden class once
          // https://github.com/ariakit/ariakit/issues/9028 is fixed.
          alwaysVisible
          {...floatingFrame.jsx({
            className: "mt-2 text-sm peer-aria-[expanded=false]:hidden",
          })}
        >
          {children}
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
    <div className="flex items-start gap-24 p-20">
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
