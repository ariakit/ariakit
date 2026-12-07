/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Dialog,
  DialogDescription,
  DialogDisclosure,
  DialogDismiss,
  DialogHeading,
} from "@ariakit/ui/components/dialog.ariakit.react";
import {
  Popover,
  PopoverDisclosure,
  PopoverHeading,
} from "@ariakit/ui/components/popover.ariakit.react";
import {
  Shell,
  ShellContent,
  ShellEnd,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellSidebar,
  ShellSidebarBody,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";

// Enough content in the main area that restyling it shows up in the style
// recalculation of the tests. It's a constant so opening a popup doesn't
// rerender it.
const updates = Array.from({ length: 300 }, (_, index) => (
  <p key={index}>Update {index + 1}</p>
));

/**
 * A team page in a shell. The page renders its popups between the parts of the
 * shell, after the header that opens them. The popups unmount when they close,
 * so they mount each time they open. The filters popover renders in place, and
 * the other popups render in a portal. A plain button opens the help dialog,
 * which has no disclosure component.
 */
export default function Example() {
  const invite = ak.useDialogStore();
  const notifications = ak.usePopoverStore();
  const filters = ak.usePopoverStore();
  const help = ak.useDialogStore();
  return (
    <Shell>
      <ShellHeader>
        <ShellContent>
          <ShellStart>Team</ShellStart>
          <ShellEnd>
            <PopoverDisclosure store={filters}>Filters</PopoverDisclosure>
            <PopoverDisclosure store={notifications}>
              Notifications
            </PopoverDisclosure>
            <DialogDisclosure store={invite}>Invite people</DialogDisclosure>
            <Button onClick={help.show}>Help</Button>
          </ShellEnd>
        </ShellContent>
      </ShellHeader>
      <Popover store={filters} unmountOnHide>
        <PopoverHeading>Filters</PopoverHeading>
        <p>Showing all updates.</p>
      </Popover>
      <Popover store={notifications} portal unmountOnHide>
        <PopoverHeading>Notifications</PopoverHeading>
        <p>No new notifications.</p>
      </Popover>
      <Dialog store={invite} unmountOnHide>
        <DialogHeading>Invite people</DialogHeading>
        <DialogDescription>
          New members can see every project of the team.
        </DialogDescription>
        <div className="flex justify-end gap-2">
          <DialogDismiss>Cancel</DialogDismiss>
          <Button $layer="brand" $kind="bevel">
            Send invite
          </Button>
        </div>
      </Dialog>
      <Dialog store={help} unmountOnHide>
        <DialogHeading>Help</DialogHeading>
        <DialogDescription>Ask the team owner for access.</DialogDescription>
        <div className="flex justify-end">
          <DialogDismiss>Close</DialogDismiss>
        </div>
      </Dialog>
      <ShellSidebar landmark="nav" aria-label="Sections" $show>
        <ShellSidebarBody>Sections</ShellSidebarBody>
      </ShellSidebar>
      <ShellMain>
        <ShellMainBody>{updates}</ShellMainBody>
      </ShellMain>
    </Shell>
  );
}
