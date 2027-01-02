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
import {
  Dialog,
  DialogDescription,
  DialogHeading,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { dialogDismiss } from "@ariakit/ui/styles/dialog";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "DialogProvider",
    side: "end",
    at: 0.08,
    provider: true,
    text: "Holds the open state. You don’t need it when you pass the state to the dialog yourself.",
    props: [{ name: "open", text: "Whether the dialog shows." }],
  },
  {
    name: "DialogDisclosure",
    side: "start",
    text: "A button that opens the dialog of the provider.",
  },
  {
    name: "Dialog",
    side: "end",
    at: 0.9,
    text: "The box over the page. It keeps the focus inside, and gives it back when it closes.",
    props: [
      { name: "open", text: "Whether it shows, without a provider." },
      { name: "onClose", text: "Runs when something asks it to close." },
      {
        name: "modal",
        text: "Whether it blocks the page behind it. On by default.",
      },
      {
        name: "backdrop",
        text: "The layer over the page behind it, or false for none.",
      },
      {
        name: "hideOnInteractOutside",
        text: "Whether a click outside closes it.",
      },
    ],
  },
  {
    name: "DialogHeading",
    side: "start",
    text: "The title. It names the dialog for screen readers.",
  },
  {
    name: "DialogDescription",
    side: "start",
    text: "Screen readers say it after the title when the dialog opens.",
  },
  {
    name: "DialogDismiss",
    side: "end",
    text: "A button that closes the dialog.",
  },
];

export default function DialogComponentAnatomyFigure() {
  const dialog = ak.useDialogStore({ open: true });
  return (
    <Anatomy
      label="The parts of a dialog"
      parts={parts}
      defaultPart="Dialog"
      width={288}
    >
      <ak.DialogProvider store={dialog}>
        <div className="grid justify-items-center gap-4">
          {/* The ref names the opener. Otherwise, the dialog is for the element
              that has the focus when it opens, and goes above the menu of the
              site around it. */}
          <ak.DialogDisclosure
            ref={dialog.setDisclosureElement}
            data-part="DialogDisclosure"
            {...button.jsx({ $lightnessPush: true })}
          >
            Show modal
          </ak.DialogDisclosure>
          <Dialog
            data-part="Dialog"
            modal={false}
            portal={false}
            hideOnEscape={false}
            hideOnInteractOutside={false}
            backdrop={false}
            autoFocusOnShow={false}
            // With the page as a part of it, it isn't above the menu of the
            // site, which then closes on Escape.
            getPersistentElements={() => [document.body]}
            // It takes its place in the stage, and not in the window.
            className="static! m-0! flex w-full flex-col gap-4 transition-none"
          >
            <DialogHeading data-part="DialogHeading">Success</DialogHeading>
            <DialogDescription data-part="DialogDescription">
              Your payment went through, and the receipt is in your inbox.
            </DialogDescription>
            <ak.DialogDismiss
              data-part="DialogDismiss"
              {...dialogDismiss.jsx({ $layer: "brand", className: "self-end" })}
            >
              OK
            </ak.DialogDismiss>
          </Dialog>
        </div>
      </ak.DialogProvider>
    </Anatomy>
  );
}
