/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/nav.ariakit.react";
import {
  Nav,
  NavGroup,
  NavGroupLabel,
  NavLink,
  NavLinkBar,
  NavLinkLabel,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  IconChartPie,
  IconHomeFilled,
  IconUserSquareRounded,
} from "@tabler/icons-react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Nav",
    side: "end",
    at: 0.05,
    text: "The navigation around all links. It adds the list for them, unless you have groups.",
    props: [
      { name: "aria-label", text: "The name for screen readers." },
      { name: "$layout", text: "A column, or one row that scrolls." },
      { name: "bar", text: "Adds a bar to the current link." },
      { name: "$guide", text: "Draws a line that joins nested links." },
      { name: "list", text: "False when the groups have their own lists." },
    ],
  },
  {
    name: "NavGroup",
    side: "end",
    at: 0.3,
    text: "Links that belong together, in a NavList of their own.",
    props: [{ name: "$divider", text: "Draws a line before the group." }],
  },
  {
    name: "NavGroupLabel",
    side: "start",
    text: "Names the group, also for screen readers.",
  },
  {
    name: "NavLink",
    side: "end",
    text: "A link, with the list item around it.",
    props: [
      { name: "href", text: "The address of its page." },
      {
        name: "currentUrl",
        text: "Marks it when this address is its own.",
      },
    ],
  },
  {
    name: "NavLinkBar",
    side: "start",
    text: "The bar of the current link. It travels to the new one when the page changes.",
    props: [{ name: "$side", text: "The start or the end of the link." }],
  },
  {
    name: "NavSlot",
    side: "start",
    text: "An icon, a count, or a shortcut beside the label.",
    props: [{ name: "$kind", text: "What is in it, such as a badge." }],
  },
  {
    name: "NavLinkLabel",
    side: "start",
    text: "The text beside a slot. With only text in the link, leave it out.",
  },
];

export default function NavigationAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a navigation"
      parts={parts}
      defaultPart="NavLink"
      width={224}
    >
      <Nav data-part="Nav" aria-label="Main" list={false}>
        <NavGroup data-part="NavGroup">
          <NavGroupLabel data-part="NavGroupLabel">Workspace</NavGroupLabel>
          <NavList>
            <NavLink
              data-part="NavLink"
              href="#home"
              aria-current="page"
              bar={<NavLinkBar data-part="NavLinkBar" />}
            >
              <NavSlot>
                <IconHomeFilled aria-hidden />
              </NavSlot>
              <NavLinkLabel>Home</NavLinkLabel>
            </NavLink>
            <NavLink href="#reports">
              <NavSlot data-part="NavSlot">
                <IconChartPie aria-hidden />
              </NavSlot>
              <NavLinkLabel>Reports</NavLinkLabel>
            </NavLink>
            <NavLink href="#team">
              <NavSlot>
                <IconUserSquareRounded aria-hidden />
              </NavSlot>
              <NavLinkLabel data-part="NavLinkLabel">Team</NavLinkLabel>
            </NavLink>
          </NavList>
        </NavGroup>
      </Nav>
    </Anatomy>
  );
}
