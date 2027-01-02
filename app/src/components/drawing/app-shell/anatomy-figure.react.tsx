/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/shell.ariakit.react";
import {
  Shell,
  ShellEnd,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellMainHeader,
  ShellSidebar,
  ShellSidebarBody,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";
import { Scaled, TextLines } from "../shell-specimen.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Shell",
    side: "end",
    at: 0.97,
    text: "The grid of the page. Its parts find their place by themselves, so their order in the code is the reading order.",
    props: [
      {
        name: "$size",
        text: "The size of the text in the bars and the sidebars.",
      },
      {
        name: "$maxWidth",
        text: "The widest that the content gets. The bars keep the full width.",
      },
    ],
  },
  {
    name: "ShellHeader",
    side: "end",
    text: "The bar at the top, which stays in view.",
    props: [
      { name: "$sticky", text: "Whether it stays. False lets it scroll away." },
      { name: "$p", text: "The space around its content." },
    ],
  },
  {
    name: "ShellStart",
    side: "top",
    text: "What is at the start of a bar, such as the logo.",
  },
  {
    name: "ShellEnd",
    side: "top",
    text: "What is at the end of a bar, such as the account.",
  },
  {
    name: "ShellSidebar",
    side: "start",
    at: 0.9,
    text: "A panel at the side. Its border is on the side of the page.",
    props: [
      { name: "open", text: "Whether it’s open." },
      { name: "landmark", text: "What it is: nav or aside." },
      { name: "$side", text: "The start or the end of the page." },
      { name: "$width", text: "How wide it is." },
      { name: "$show", text: "The page width from which it shows." },
    ],
  },
  {
    name: "ShellSidebarBody",
    side: "start",
    at: 0.3,
    text: "The area of the sidebar that scrolls.",
  },
  {
    name: "ShellMain",
    side: "end",
    at: 0.8,
    text: "The main content, which screen readers can go to.",
    props: [
      {
        name: "$size",
        text: "The size of its text, which also sets the width of its column.",
      },
    ],
  },
  {
    name: "ShellMainHeader",
    side: "end",
    text: "A bar above the content. It stays in view below the header.",
    props: [{ name: "$show", text: "The page width from which it shows." }],
  },
  {
    name: "ShellMainBody",
    side: "end",
    at: 0.4,
    text: "Puts the content in the column in the middle.",
  },
];

// The page lays out at this size, and the stage shows it smaller.
const PAGE_WIDTH = 900;
const PAGE_HEIGHT = 560;

export default function ShellAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of an app shell"
      parts={parts}
      defaultPart="ShellMain"
      width={368}
    >
      <Scaled
        width={PAGE_WIDTH}
        height={PAGE_HEIGHT}
        className="rounded-lg outline outline-(--ak-edge)"
      >
        <Shell data-part="Shell">
          <ShellHeader data-part="ShellHeader">
            <ShellStart data-part="ShellStart">
              <span className="text-xl font-semibold">Acme</span>
            </ShellStart>
            <ShellEnd data-part="ShellEnd">
              <div className="size-9 rounded-full bg-current opacity-12 forced-color-adjust-none" />
            </ShellEnd>
          </ShellHeader>
          {/* With a larger font, the page in the picture is too narrow for a
              sidebar by default. */}
          <ShellSidebar
            data-part="ShellSidebar"
            landmark="nav"
            $width="sm"
            $show
          >
            <ShellSidebarBody data-part="ShellSidebarBody">
              <TextLines lines={6} className="p-3 forced-color-adjust-none" />
            </ShellSidebarBody>
          </ShellSidebar>
          <ShellMain data-part="ShellMain">
            <ShellMainHeader data-part="ShellMainHeader">
              <ShellStart>
                <span className="text-xl font-semibold">Installation</span>
              </ShellStart>
            </ShellMainHeader>
            <ShellMainBody data-part="ShellMainBody">
              <div className="grid gap-7 py-6">
                <TextLines lines={4} className="forced-color-adjust-none" />
                <TextLines lines={4} className="forced-color-adjust-none" />
              </div>
            </ShellMainBody>
          </ShellMain>
        </Shell>
      </Scaled>
    </Anatomy>
  );
}
