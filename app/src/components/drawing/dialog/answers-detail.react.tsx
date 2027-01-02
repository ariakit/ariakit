/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  DialogDescription,
  DialogDisclosure,
  DialogDismiss,
  DialogHeader,
  DialogHeaderContent,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { useState } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";
import { SpecimenDialog, SpecimenHeading } from "./specimen-dialog.react.tsx";
import { SpecimenWindow } from "./specimen-window.react.tsx";

interface TripProps {
  /** The button that keeps the trip. */
  keep: string;
  /** The button that cancels it. */
  cancel: string;
}

function Trip({ keep, cancel }: TripProps) {
  const [canceled, setCanceled] = useState(false);
  return (
    <SpecimenWindow>
      <SpecimenDialog
        disclosure={
          <div className="grid justify-items-center gap-4 p-4 text-center">
            <div>
              <p className="text-base font-medium">Weekend in Porto</p>
              <p role="status" className="ak-ink-70">
                {canceled ? "Your trip is canceled" : "Booked for May 8–10"}
              </p>
            </div>
            {/* One button for both, so it keeps the focus. */}
            <DialogDisclosure
              $lightnessPush
              toggleOnClick={!canceled}
              onClick={() => setCanceled(false)}
            >
              {canceled ? "Book again" : "Cancel trip"}
            </DialogDisclosure>
          </div>
        }
        $maxWidth={72}
        // With very large text, the window of a phone is too small for it.
        className="grid gap-4 overflow-y-auto text-sm"
      >
        <DialogHeader>
          <DialogHeaderContent>
            <SpecimenHeading>Cancel this trip?</SpecimenHeading>
            <DialogDescription>
              You lose your seat and your room.
            </DialogDescription>
          </DialogHeaderContent>
        </DialogHeader>
        <div className="flex flex-wrap gap-2 *:flex-1">
          <DialogDismiss $lightnessPush>{keep}</DialogDismiss>
          <DialogDismiss $layer="danger" onClick={() => setCanceled(true)}>
            {cancel}
          </DialogDismiss>
        </div>
      </SpecimenDialog>
    </SpecimenWindow>
  );
}

export default function DialogAnswersDetail() {
  return (
    <DoDontDrawing
      label="A question whose buttons name the actions, and one with Cancel and OK"
      do={{
        text: "Name each button after what it does. Each answer is clear on its own.",
        children: <Trip keep="Keep trip" cancel="Cancel trip" />,
      }}
      dont={{
        text: "Use “Cancel” and “OK”. It’s not clear which one cancels the trip.",
        children: <Trip keep="Cancel" cancel="OK" />,
      }}
    />
  );
}
