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
import { button, buttonSeparator } from "@ariakit/ui/styles/button";
import { frame } from "@ariakit/ui/styles/frame";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "Toolbar",
    side: "start",
    text: "The row of controls. The Tab key goes to it once, and the arrow keys move between its items. Give it a name with aria-label.",
    props: [
      {
        name: "orientation",
        text: "Which arrow keys move the focus. The left and right ones by default.",
      },
      {
        name: "focusLoop",
        text: "Whether the arrow keys go from the last item to the first one. They do by default.",
      },
    ],
  },
  {
    name: "ToolbarItem",
    side: "top",
    text: "A button in the toolbar. For another control, such as a text field, use its render prop.",
    props: [
      { name: "disabled", text: "The arrow keys go past it." },
      {
        name: "accessibleWhenDisabled",
        text: "Keeps a disabled item in reach of the arrow keys.",
      },
    ],
  },
  {
    name: "ToolbarSeparator",
    side: "top",
    text: "A line between two groups of items. The arrow keys go past it.",
  },
];

export default function ToolbarAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a toolbar"
      parts={parts}
      defaultPart="Toolbar"
      width={280}
    >
      <ak.Toolbar
        data-part="Toolbar"
        aria-label="Editing"
        {...frame.jsx({
          $lighten: true,
          $rounded: "xl",
          $border: true,
          $p: 1,
          $gap: true,
          className: "mx-auto flex w-fit",
        })}
      >
        <ak.ToolbarItem
          data-part="ToolbarItem"
          {...button.jsx({ $size: "sm" })}
        >
          Undo
        </ak.ToolbarItem>
        <ak.ToolbarItem disabled {...button.jsx({ $size: "sm" })}>
          Redo
        </ak.ToolbarItem>
        <ak.ToolbarSeparator
          data-part="ToolbarSeparator"
          {...buttonSeparator.jsx()}
        />
        <ak.ToolbarItem {...button.jsx({ $size: "sm" })}>Copy</ak.ToolbarItem>
        <ak.ToolbarItem {...button.jsx({ $size: "sm" })}>Paste</ak.ToolbarItem>
      </ak.Toolbar>
    </Anatomy>
  );
}
