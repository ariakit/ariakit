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
  DialogProvider,
  DialogScroller,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { Input } from "@ariakit/ui/components/input.ariakit.react";
import { useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

const releaseNotes = [
  "Popovers now lift off the surface behind them and take an adaptive edge, so they read as raised material on light and dark pages alike.",
  "Dialogs cap their height to the visual viewport, so a virtual keyboard shrinks them instead of covering their actions.",
  "Tooltips wrap long labels instead of running across the page, and keep their padding on every line.",
];

// Enough sections to outgrow any desktop viewport, so the dialog reaches the
// cap that Ariakit measures from the visual viewport.
const termsSections = Array.from(
  { length: 12 },
  (_, index) =>
    `Section ${index + 1}. You keep the rights to the content you create. We only use it to run the service, and we remove it when you delete your account.`,
);

/**
 * A dialog with a form. Saving submits the form, stores the new name and closes
 * the dialog. The dialog unmounts when it closes, so the field starts from the
 * saved name each time it opens.
 */
function RenameProjectExample() {
  const [name, setName] = useState("Ariakit UI");
  const store = ak.useDialogStore();
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="ak-ink-70 text-sm">Current name: {name}</p>
      <DialogProvider store={store}>
        <DialogDisclosure $kind="bevel">Rename project</DialogDisclosure>
        <Dialog unmountOnHide className="flex flex-col gap-4">
          <DialogHeading>Rename project</DialogHeading>
          <DialogDescription>
            Pick a name your team will recognize.
          </DialogDescription>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const next = data.get("name");
              if (typeof next === "string" && next.trim()) {
                setName(next.trim());
              }
              store.hide();
            }}
          >
            <Input name="name" defaultValue={name} aria-label="Project name" />
            <div className="flex justify-end gap-2">
              <DialogDismiss>Cancel</DialogDismiss>
              <Button type="submit" $layer="brand" $kind="bevel">
                Save
              </Button>
            </div>
          </form>
        </Dialog>
      </DialogProvider>
    </div>
  );
}

interface DialogCloseButtonProps {
  label?: string;
}

// Passes its optional label on as is, so the dismiss gets an aria-label prop
// that is present but undefined.
// https://github.com/ariakit/ariakit/pull/7465#discussion_r3992662589
function DialogCloseButton({ label }: DialogCloseButtonProps) {
  return <DialogDismiss aria-label={label} />;
}

interface DialogLabeledCloseButtonProps {
  /** Whether the button shows its text label. */
  showLabel: boolean;
}

// Shows its label conditionally, so the dismiss gets children that are present
// but false.
// https://github.com/ariakit/ariakit/issues/8361
function DialogLabeledCloseButton({
  showLabel,
}: DialogLabeledCloseButtonProps) {
  return <DialogDismiss>{showLabel && "Close"}</DialogDismiss>;
}

export default function DialogExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="A raised surface over a blurred wash of the page. It stretches between the viewport insets up to a maximum width."
        code={`
          <DialogProvider>
            <DialogDisclosure $kind="bevel">View receipt</DialogDisclosure>
            <Dialog>
              <DialogHeading>Success</DialogHeading>
              <DialogDescription>…</DialogDescription>
              <DialogDismiss $kind="bevel">OK</DialogDismiss>
            </Dialog>
          </DialogProvider>
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">View receipt</DialogDisclosure>
          <Dialog className="flex flex-col gap-4">
            <DialogHeading>Success</DialogHeading>
            <DialogDescription>
              Your payment has been processed. We have emailed your receipt.
            </DialogDescription>
            <div className="flex justify-end gap-2">
              <DialogDismiss $kind="bevel">OK</DialogDismiss>
            </div>
          </Dialog>
        </DialogProvider>
      </Example>

      <Example
        title="Close button"
        description="A dismiss without children is a square icon button at the end of the heading row."
        code={`
          <DialogProvider>
            <DialogDisclosure $kind="bevel">Invite member</DialogDisclosure>
            <Dialog>
              <DialogHeading>Invite sent</DialogHeading>
              <DialogDismiss />
              <DialogDescription>…</DialogDescription>
            </Dialog>
          </DialogProvider>
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">Invite member</DialogDisclosure>
          <Dialog className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <DialogHeading>Invite sent</DialogHeading>
              <DialogDismiss />
            </div>
            <DialogDescription>
              We emailed an invite to the new member.
            </DialogDescription>
          </Dialog>
        </DialogProvider>
      </Example>

      <Example
        title="Form"
        description="A field and an end-aligned action row. Save submits the form, and the dialog closes with the new name."
        code={`
          <DialogProvider>
            <DialogDisclosure $kind="bevel">Rename project</DialogDisclosure>
            <Dialog>
              <DialogHeading>Rename project</DialogHeading>
              <DialogDescription>…</DialogDescription>
              <Input />
              <DialogDismiss>Cancel</DialogDismiss>
              <Button type="submit" $layer="brand" $kind="bevel">Save</Button>
            </Dialog>
          </DialogProvider>
        `}
      >
        <RenameProjectExample />
      </Example>

      <Example
        title="Scroll body with header and footer"
        description="The max-h-64 class caps the dialog. The body scrolls between the fixed heading and action, and bleeds to the side edges."
        code={`
          <DialogProvider>
            <DialogDisclosure $kind="bevel">Release notes</DialogDisclosure>
            <Dialog>
              <DialogHeading>Release notes</DialogHeading>
              <DialogScroller>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
              </DialogScroller>
              <DialogDismiss $kind="bevel">Done</DialogDismiss>
            </Dialog>
          </DialogProvider>
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">Release notes</DialogDisclosure>
          <Dialog className="flex max-h-64 flex-col">
            <DialogHeading>Release notes</DialogHeading>
            <DialogScroller className="grid gap-3">
              {releaseNotes.map((note) => (
                <DialogDescription key={note}>{note}</DialogDescription>
              ))}
            </DialogScroller>
            <div className="flex justify-end gap-2">
              <DialogDismiss $kind="bevel">Done</DialogDismiss>
            </div>
          </Dialog>
        </DialogProvider>
      </Example>

      <Example
        title="Long content"
        description="Content taller than the viewport. The dialog stops at the viewport insets, and only the body scrolls."
        code={`
          <DialogProvider>
            <DialogDisclosure $kind="bevel">Terms of service</DialogDisclosure>
            <Dialog>
              <DialogHeading>Terms of service</DialogHeading>
              <DialogScroller>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
                <DialogDescription>…</DialogDescription>
              </DialogScroller>
              <DialogDismiss $kind="bevel">Agree</DialogDismiss>
            </Dialog>
          </DialogProvider>
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">Terms of service</DialogDisclosure>
          <Dialog className="flex flex-col">
            <DialogHeading>Terms of service</DialogHeading>
            <DialogScroller className="grid gap-3">
              {termsSections.map((section) => (
                <DialogDescription key={section}>{section}</DialogDescription>
              ))}
            </DialogScroller>
            <div className="flex justify-end gap-2">
              <DialogDismiss $kind="bevel">Agree</DialogDismiss>
            </div>
          </Dialog>
        </DialogProvider>
      </Example>

      <Example
        title="Custom max width"
        description="The max-w-64 class narrows the dialog below its default maximum width. It stays centered between the insets."
        code={`
          <DialogProvider>
            <DialogDisclosure $kind="bevel">Sign out</DialogDisclosure>
            <Dialog>
              <DialogHeading>Sign out?</DialogHeading>
              <DialogDescription>…</DialogDescription>
              <DialogDismiss>Cancel</DialogDismiss>
              <DialogDismiss $kind="bevel">Sign out</DialogDismiss>
            </Dialog>
          </DialogProvider>
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">Sign out</DialogDisclosure>
          <Dialog className="flex max-w-64 flex-col gap-4">
            <DialogHeading>Sign out?</DialogHeading>
            <DialogDescription>
              You can sign back in at any time.
            </DialogDescription>
            <div className="flex justify-end gap-2">
              <DialogDismiss>Cancel</DialogDismiss>
              <DialogDismiss $kind="bevel">Sign out</DialogDismiss>
            </div>
          </Dialog>
        </DialogProvider>
      </Example>

      <Example
        title="Brand surface"
        description="The dialog, its ink and its dismiss take the brand color. The backdrop does not, because it washes the page behind the dialog."
        code={`
          <DialogProvider>
            <DialogDisclosure $kind="bevel">Upgrade</DialogDisclosure>
            <Dialog $layer="brand">
              <DialogHeading>Upgrade to Pro</DialogHeading>
              <DialogDescription>…</DialogDescription>
              <DialogDismiss $kind="bevel">Maybe later</DialogDismiss>
            </Dialog>
          </DialogProvider>
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">Upgrade</DialogDisclosure>
          <Dialog $layer="brand" className="flex flex-col gap-4">
            <DialogHeading>Upgrade to Pro</DialogHeading>
            <DialogDescription>
              Unlock unlimited projects and priority support.
            </DialogDescription>
            <div className="flex justify-end gap-2">
              <DialogDismiss $kind="bevel">Maybe later</DialogDismiss>
            </div>
          </Dialog>
        </DialogProvider>
      </Example>

      <Example
        title="Nested dialogs"
        description="A dialog opened from another one shows on top of it. Escape closes the inner dialog first, and focus goes back to the button that opened it."
        code={`
          <DialogProvider>
            <DialogDisclosure $kind="bevel">Project settings</DialogDisclosure>
            <Dialog>
              <DialogHeading>Project settings</DialogHeading>
              <DialogDescription>…</DialogDescription>
              <DialogProvider>
                <DialogDisclosure>Delete project</DialogDisclosure>
                <Dialog>
                  <DialogHeading>Delete project?</DialogHeading>
                  <DialogDescription>…</DialogDescription>
                  <DialogDismiss>Cancel</DialogDismiss>
                  <DialogDismiss $layer="danger" $kind="bevel">Delete</DialogDismiss>
                </Dialog>
              </DialogProvider>
              <DialogDismiss $kind="bevel">Done</DialogDismiss>
            </Dialog>
          </DialogProvider>
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">Project settings</DialogDisclosure>
          <Dialog className="flex flex-col gap-4">
            <DialogHeading>Project settings</DialogHeading>
            <DialogDescription>
              Rename, transfer or delete this project.
            </DialogDescription>
            <div className="flex justify-end gap-2">
              <DialogProvider>
                <DialogDisclosure>Delete project</DialogDisclosure>
                <Dialog className="flex max-w-80 flex-col gap-4">
                  <DialogHeading>Delete project?</DialogHeading>
                  <DialogDescription>
                    This removes the project for every member.
                  </DialogDescription>
                  <div className="flex justify-end gap-2">
                    <DialogDismiss>Cancel</DialogDismiss>
                    <DialogDismiss $layer="danger" $kind="bevel">
                      Delete
                    </DialogDismiss>
                  </div>
                </Dialog>
              </DialogProvider>
              <DialogDismiss $kind="bevel">Done</DialogDismiss>
            </div>
          </Dialog>
        </DialogProvider>
      </Example>

      {/*
        Regression fixtures: an icon-only dismiss whose label prop is present
        but undefined.
      */}
      <Example
        title="Dismiss with an optional label"
        description="A wrapper passes its optional label on to the dismiss. Without a label, the dismiss keeps its default name."
        code={`
          <DialogDismiss aria-label={label} />
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">View messages</DialogDisclosure>
          <Dialog className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <DialogHeading>Messages</DialogHeading>
              <DialogCloseButton />
            </div>
            <DialogDescription>No new messages.</DialogDescription>
          </Dialog>
        </DialogProvider>
      </Example>

      {/* Regression fixture: an icon-only dismiss whose children are empty. */}
      <Example
        title="Dismiss with a conditional label"
        description="A wrapper shows the dismiss label only on a condition. When the condition is false, the dismiss keeps its icon and default name."
        code={`
          <DialogDismiss>{showLabel && "Close"}</DialogDismiss>
        `}
      >
        <DialogProvider>
          <DialogDisclosure $kind="bevel">View reminders</DialogDisclosure>
          <Dialog className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <DialogHeading>Reminders</DialogHeading>
              <DialogLabeledCloseButton showLabel={false} />
            </div>
            <DialogDescription>No upcoming reminders.</DialogDescription>
          </Dialog>
        </DialogProvider>
      </Example>
    </ExampleGrid>
  );
}
