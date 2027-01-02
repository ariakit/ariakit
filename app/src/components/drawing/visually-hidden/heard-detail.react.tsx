/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button, VisuallyHidden } from "@ariakit/react";
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { IconTrash } from "@tabler/icons-react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

export default function VisuallyHiddenHeardDetail() {
  return (
    <HeardRows label="What a screen reader gets from a button and three links">
      <HeardRow
        selector="button"
        element={
          <Button {...button.jsx({ $lightnessPush: true })}>
            <ButtonSlot>
              <IconTrash aria-hidden />
            </ButtonSlot>
            <VisuallyHidden>Delete</VisuallyHidden>
          </Button>
        }
      >
        People see only an icon. Without the hidden text, the button has no
        name.
      </HeardRow>
      <HeardRow
        selector="a"
        element={<Link href="#accessibility">Learn more</Link>}
      >
        In a list of links, it’s the same as every other Learn more.
      </HeardRow>
      <HeardRow
        selector="a"
        element={
          <Link href="#accessibility">
            Learn more<VisuallyHidden> about Mars</VisuallyHidden>
          </Link>
        }
      >
        Hidden text adds to the visible text.
      </HeardRow>
      <HeardRow
        selector="a"
        element={
          <Link href="#accessibility" aria-label="Mars">
            Learn more
          </Link>
        }
      >
        An <Code>aria-label</Code> replaces the visible text, so here the name
        doesn’t have the words that people see.
      </HeardRow>
    </HeardRows>
  );
}
