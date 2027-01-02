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
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  DialogDisclosure,
  DialogProvider,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { IconAlignRight, IconChevronDown } from "@tabler/icons-react";
import type { MouseEvent, ReactElement, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { AppNavigation } from "#app/components/app-navigation.react.tsx";
import type { AppNavigationProps } from "#app/components/app-navigation.react.tsx";
import { AppToc } from "#app/components/app-toc.react.tsx";
import type { AppTocData } from "#app/lib/app.ts";

interface SheetProps {
  /** The name of the sheet. */
  label: string;
  /** The button that opens and closes the sheet. */
  button: ReactElement;
  children: ReactNode;
}

/**
 * A sheet that fades down from the bar around it and covers the page below. The
 * bar stays in reach, so its buttons can close the sheet or open another one.
 * Render it in a sticky bar. See app-shell.css.
 */
function Sheet({ label, button, children }: SheetProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // The page must not scroll under the sheet. The scroll lock of a modal dialog
  // moves the page on iOS, which would take the sticky bar away.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.dataset.appSheetOpen = "";
    return () => {
      delete root.dataset.appSheetOpen;
    };
  }, [open]);

  // A wider shell hides the bar with its sheets, such as after a person turns a
  // tablet, so an open one must not lock the page or come back later. The width
  // of the window can't tell this, because it includes the scrollbar.
  useEffect(() => {
    if (!open) return;
    const button = buttonRef.current;
    if (!button) return;
    const observer = new ResizeObserver(() => {
      if (button.getClientRects().length) return;
      setOpen(false);
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [open]);

  // A link to the page that shows, or to a place on it, loads no other page
  // that would close the sheet.
  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    if (!event.target.closest("a")) return;
    setOpen(false);
  };

  return (
    <DialogProvider open={open} setOpen={setOpen}>
      <DialogDisclosure ref={buttonRef} render={button} />
      <ak.Dialog
        modal={false}
        unmountOnHide
        aria-label={label}
        data-app-sheet
        className="ak-layer"
        onClick={onClick}
      >
        {children}
      </ak.Dialog>
    </DialogProvider>
  );
}

export interface AppMenuProps extends Omit<AppNavigationProps, "menu"> {
  /** The name of the page, which the button shows. */
  title?: string;
}

/** The name of the page on a phone, which opens the menu of the site. */
export function AppMenu({ title, ...props }: AppMenuProps) {
  return (
    <Sheet
      label="Menu"
      button={
        <Button $p={1.5} $gap={1.5} className="group/menu max-w-full min-w-0">
          <span className="min-w-0 truncate">
            {title ? (
              <>
                <span className="sr-only">Menu, </span>
                {title}
              </>
            ) : (
              "Menu"
            )}
          </span>
          <ButtonSlot>
            <IconChevronDown
              aria-hidden
              className="transition-[rotate] duration-200 group-aria-expanded/menu:rotate-180 motion-reduce:transition-none"
            />
          </ButtonSlot>
        </Button>
      }
    >
      <nav aria-label="Site">
        <AppNavigation {...props} menu />
      </nav>
    </Sheet>
  );
}

/** The button on a phone that opens the table of contents. */
export function AppTocMenu(props: AppTocData) {
  return (
    <Sheet
      label="Contents"
      button={
        <Button $p={1.5} aria-label="On this page">
          <ButtonSlot>
            <IconAlignRight aria-hidden />
          </ButtonSlot>
        </Button>
      }
    >
      <nav aria-label="On this page">
        <AppToc {...props} sheet />
      </nav>
    </Sheet>
  );
}
