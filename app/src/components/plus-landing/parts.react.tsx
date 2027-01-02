/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import type { button } from "@ariakit/ui/styles/button";
import { IconArrowDown, IconArrowRight } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Crosshair } from "#app/components/crosshair.react.tsx";
import { getDocumentProps } from "#app/lib/paths.ts";

export interface ArrowLinkProps extends ButtonProps {
  href: string;
  children: ReactNode;
}

/** A button that goes to another page, or down to a part of this one. */
export function ArrowLink({ href, children, ...props }: ArrowLinkProps) {
  const Arrow = href.startsWith("#") ? IconArrowDown : IconArrowRight;
  return (
    <Button<typeof button>
      $rounded="lg"
      $forceRounded
      // The push is for the surface of the page. It would make a color pale.
      $lightnessPush={!props.$layer}
      render={<a href={href} {...getDocumentProps(href)} />}
      {...props}
    >
      <ButtonLabel>{children}</ButtonLabel>
      <ButtonSlot>
        <Arrow aria-hidden />
      </ButtonSlot>
    </Button>
  );
}

/**
 * Words of a title in a box, with crosshairs in the color of the Plus link. The
 * arms of the crosshairs are as long at every size of the text.
 */
export function Marked({ children }: { children: ReactNode }) {
  return (
    <span className="relative mx-[calc(0.05em+4px)] inline-block whitespace-nowrap">
      {children}
      {/* It goes into the space around the words. The font has less space before
          a letter than after it. */}
      <Crosshair
        active
        className="inset-x-auto! inset-y-[0.02em]! -start-[0.09em]! -end-[0.14em]!"
      />
    </span>
  );
}
