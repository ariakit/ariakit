/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  DialogClose,
  DialogDescription,
  DialogDisclosure,
  DialogDismiss,
  DialogHeader,
  DialogHeaderContent,
} from "@ariakit/ui/components/dialog.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import type { ReactNode } from "react";
import { useId, useRef, useState } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";
import { SpecimenDialog, SpecimenHeading } from "./specimen-dialog.react.tsx";
import { SpecimenWindow } from "./specimen-window.react.tsx";

const fields = [
  { label: "Name", value: "Night owls" },
  { label: "City", value: "Porto" },
];

interface TeamProps {
  /** Runs when a person changes a field. */
  onChange?: () => void;
  /** The button that saves the fields, and what's beside it. */
  children: ReactNode;
}

function Team({ onChange, children }: TeamProps) {
  const id = useId();
  return (
    <div className="grid w-full gap-4 p-4">
      <p className="text-base font-medium">Your team</p>
      {fields.map(({ label, value }) => (
        <InputField key={label}>
          <InputLabel htmlFor={`${id}-${label}`}>{label}</InputLabel>
          <Input
            id={`${id}-${label}`}
            autoComplete="off"
            defaultValue={value}
            onChange={onChange}
          />
        </InputField>
      ))}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {children}
      </div>
    </div>
  );
}

function MessageOnPage() {
  const [changed, setChanged] = useState(false);
  const [saves, setSaves] = useState(0);
  const save = () => {
    setChanged(false);
    setSaves(saves + 1);
  };
  return (
    <SpecimenWindow tall>
      <div className="absolute inset-0 grid place-items-center">
        <Team onChange={() => setChanged(true)}>
          <Button $layer="brand" onClick={save}>
            Save
          </Button>
          <p role="status">
            {!changed && (
              // The message fades in again after each save, also when
              // nothing is different.
              <span
                key={saves}
                className="motion-safe:transition-opacity motion-safe:duration-500 motion-safe:starting:opacity-0"
              >
                Changes saved
              </span>
            )}
          </p>
        </Team>
      </div>
    </SpecimenWindow>
  );
}

function MessageInDialog() {
  const okRef = useRef<HTMLButtonElement>(null);
  return (
    <SpecimenWindow tall>
      <SpecimenDialog
        disclosure={
          <Team>
            <DialogDisclosure $layer="brand">Save</DialogDisclosure>
          </Team>
        }
        initialFocus={okRef}
        $maxWidth={72}
        className="grid gap-4 text-sm"
      >
        <DialogHeader>
          <DialogHeaderContent>
            <SpecimenHeading>Changes saved</SpecimenHeading>
            <DialogDescription>Your team can see them.</DialogDescription>
          </DialogHeaderContent>
          <DialogClose />
        </DialogHeader>
        <div className="flex justify-end">
          <DialogDismiss ref={okRef} $layer="brand">
            OK
          </DialogDismiss>
        </div>
      </SpecimenDialog>
    </SpecimenWindow>
  );
}

export default function DialogMessageDetail() {
  return (
    <DoDontDrawing
      label="A message beside the button, and the same message in a dialog"
      do={{
        text: "Show a message on the page. People read it and go on.",
        children: <MessageOnPage />,
      }}
      dont={{
        text: "Open a dialog for it. People have to close it before they can go on.",
        children: <MessageInDialog />,
      }}
    />
  );
}
