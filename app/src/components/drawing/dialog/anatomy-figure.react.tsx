/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useDialogStore } from "@ariakit/react";
import type * as ui from "@ariakit/ui/components/dialog.ariakit.react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogDismiss,
  DialogHeader,
  DialogHeaderContent,
  DialogHeaderSlot,
  DialogHeading,
  DialogProvider,
  DialogScroller,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { IconClipboardList } from "@tabler/icons-react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import {
  Anatomy,
  getPadding,
  getSize,
  getSpaceBeside,
} from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Dialog",
    side: "start",
    at: 0.93,
    text: "The box over the page. It keeps the focus inside, and gives it back when it closes.",
    props: [
      {
        name: "$p",
        text: "The space around the content.",
        mark: (boxes) => getPadding(boxes.Dialog, boxes.DialogHeader),
      },
      {
        name: "$maxWidth",
        text: "The width, when the window has room for it.",
        mark: ({ Dialog }) =>
          Dialog?.isMaxWidth ? getSize(Dialog, "x") : null,
      },
      { name: "$placement", text: "The center, or a side for a sheet." },
      { name: "$height", text: "A height that doesn’t follow the content." },
    ],
  },
  {
    name: "DialogHeader",
    side: "start",
    at: 0.9,
    text: "The row at the top. It lines up the icon, the title, and the close button.",
    props: [
      {
        name: "$gap",
        text: "The space beside the title, also before the close button.",
        mark: (boxes) =>
          getSpaceBeside(boxes.DialogHeaderContent, boxes.DialogClose),
      },
    ],
  },
  {
    name: "DialogHeaderSlot",
    side: "start",
    at: 0.3,
    text: "An icon, an avatar, or a picture before the title.",
    props: [
      {
        name: "$size",
        text: "The size of the slot.",
        mark: (boxes) => getSize(boxes.DialogHeaderSlot, "x"),
      },
      { name: "$layer", text: "Its color, such as brand or danger." },
      { name: "$rowSpan", text: "The lines of text that it’s beside." },
    ],
  },
  {
    name: "DialogHeaderContent",
    side: "top",
    at: 0.8,
    text: "Holds the title and the description, and takes the free width.",
  },
  {
    name: "DialogHeading",
    side: "top",
    at: 0.15,
    text: "The title. Screen readers say it when the dialog opens.",
    props: [{ name: "$size", text: "The size of its text." }],
  },
  {
    name: "DialogDescription",
    side: "end",
    text: "A short text that screen readers say after the title.",
    props: [
      { name: "$size", text: "The size of its text, next to the dialog’s." },
    ],
  },
  {
    name: "DialogClose",
    side: "end",
    at: 0.3,
    text: "The button in the corner. It’s as far from the top as from the side.",
  },
  {
    name: "DialogScroller",
    side: "end",
    text: "Long content, which scrolls while the title and the buttons stay in view.",
  },
  {
    name: "DialogDismiss",
    side: "end",
    text: "Any other button that closes the dialog, after its onClick runs.",
    props: [{ name: "$layer", text: "Its color, such as brand." }],
  },
];

export default function DialogAnatomyFigure() {
  const dialog = useDialogStore({ open: true });
  return (
    <Anatomy
      label="The parts of a dialog"
      parts={parts}
      defaultPart="Dialog"
      width={288}
    >
      <DialogProvider store={dialog}>
        {/* Otherwise, the dialog is for the element that has the focus when it
            opens, and goes above the menu of the site around it. */}
        <div ref={dialog.setDisclosureElement}>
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
            $maxWidth={72}
            // It takes its place in the stage, and not in the window.
            className="static! m-0! flex w-full flex-col gap-4 transition-none"
          >
            <DialogHeader data-part="DialogHeader">
              <DialogHeaderSlot
                data-part="DialogHeaderSlot"
                $layer="brand"
                $size="xl"
                $rowSpan={2}
              >
                <IconClipboardList aria-hidden />
              </DialogHeaderSlot>
              <DialogHeaderContent data-part="DialogHeaderContent">
                <DialogHeading data-part="DialogHeading">
                  House rules
                </DialogHeading>
                <DialogDescription data-part="DialogDescription">
                  For guests of the cabin
                </DialogDescription>
              </DialogHeaderContent>
              <DialogClose data-part="DialogClose" />
            </DialogHeader>
            <DialogScroller data-part="DialogScroller" className="h-34">
              <div className="grid gap-3">
                <p>Check in after 3 p.m. The key is in the box by the door.</p>
                <p>
                  Keep the music low after 10 p.m., because the walls are thin.
                </p>
                <p>
                  Put the glass in the green bin and the paper in the blue one.
                </p>
              </div>
            </DialogScroller>
            <DialogDismiss
              data-part="DialogDismiss"
              $layer="brand"
              className="self-end"
            >
              Got it
            </DialogDismiss>
          </Dialog>
        </div>
      </DialogProvider>
    </Anatomy>
  );
}
