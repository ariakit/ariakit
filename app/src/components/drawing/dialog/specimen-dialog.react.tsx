/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type {
  DialogHeadingProps,
  DialogProps,
} from "@ariakit/ui/components/dialog.ariakit.react";
import {
  Dialog,
  DialogDisclosure,
  DialogHeading,
  DialogProvider,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { cx } from "clava";
import type { CSSProperties, ReactElement } from "react";
import { useRef, useState } from "react";

/** Finds the dialog of a stage while it's open and doesn't move. */
export function getSpecimenDialog(stage: HTMLElement) {
  const dialog = stage.querySelector("[role=dialog][data-open]");
  const moves = dialog
    ?.getAnimations()
    .some((animation) => animation.playState === "running");
  return moves ? null : dialog;
}

export interface SpecimenDialogProps extends DialogProps {
  /**
   * The height of the window around the dialog, before its scale. By default,
   * it's the height of the closest size container.
   */
  windowHeight?: number;
  /**
   * The name of the button that opens the dialog again, or the page behind the
   * dialog, with a `DialogDisclosure` of its own.
   */
  disclosure: string | ReactElement;
}

/**
 * A real dialog for a small window of its own, which is the closest element
 * with a transform or with layout containment. It's open from the start, and a
 * person can close it and open it again. It takes no focus until then, and
 * leaves the rest of the site usable.
 */
export function SpecimenDialog({
  windowHeight,
  disclosure,
  style,
  className,
  children,
  ...props
}: SpecimenDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  const [used, setUsed] = useState(false);
  const dialogStyle: CSSProperties & Record<`--${string}`, string> = {
    ...style,
    "--specimen-height": windowHeight == null ? "100cqh" : `${windowHeight}px`,
  };
  return (
    <DialogProvider
      open={open}
      setOpen={(next) => {
        setOpen(next);
        setUsed(true);
      }}
    >
      {/* The dialog covers the button, so the Tab key skips it until then. */}
      <div inert={open} className="absolute inset-0 grid place-items-center">
        {typeof disclosure === "string" ? (
          <DialogDisclosure $lightnessPush>{disclosure}</DialogDisclosure>
        ) : (
          disclosure
        )}
      </div>
      <Dialog
        ref={dialogRef}
        modal={false}
        portal={false}
        backdrop
        autoFocusOnShow={used}
        hideOnInteractOutside={false}
        // With the page as a part of it, it isn't above the other dialogs, and
        // each of them closes on its own Escape.
        getPersistentElements={() => [document.body]}
        // The page has other dialogs, and Escape in them isn't for this one.
        hideOnEscape={(event) => {
          const { target } = event;
          if (!(target instanceof Node)) return false;
          return !!dialogRef.current?.contains(target);
        }}
        {...props}
        style={dialogStyle}
        className={cx(
          // Ariakit sets the height of the real window on the element.
          "[--dialog-viewport-height:var(--specimen-height)]! text-base",
          // On a screen with a pixel ratio of 1, Chromium mirrors parts of the
          // page in the blur of an element with a smaller scale.
          "ui-backdrop:backdrop-blur-none!",
          className,
        )}
      >
        {children}
      </Dialog>
    </DialogProvider>
  );
}

/**
 * The title of the dialog. It names the dialog, but the outline of the page has
 * no place for a heading of a drawing.
 */
export function SpecimenHeading(props: DialogHeadingProps) {
  return (
    <DialogHeading
      render={<div />}
      role="none"
      aria-level={undefined}
      {...props}
    />
  );
}
