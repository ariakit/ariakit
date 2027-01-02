/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/breadcrumb.ariakit.react";
import {
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbLabel,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbSlot,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { IconHome, IconScissors } from "@tabler/icons-react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Breadcrumb",
    side: "start",
    at: 0.8,
    text: "The navigation around the steps, with the list for them.",
    props: [
      { name: "aria-label", text: "The name for screen readers." },
      {
        name: "$scroll",
        text: "Keeps the steps on one row, which scrolls to the side.",
      },
    ],
  },
  {
    name: "BreadcrumbLink",
    side: "start",
    at: 0.2,
    text: "A step that links to its page. It adds the list item around the link.",
    props: [
      { name: "href", text: "The address of its page." },
      { name: "separator", text: "Adds the mark before it." },
      {
        name: "currentUrl",
        text: "Marks the link that leads to this address as the current page.",
      },
    ],
  },
  {
    name: "BreadcrumbSlot",
    side: "top",
    text: "An icon or a picture in a step. A step without text needs an aria-label.",
  },
  {
    name: "BreadcrumbLabel",
    side: "end",
    at: 0.2,
    text: "The text beside a slot. With only text in the step, leave it out.",
    props: [
      {
        name: "$truncate",
        text: "Cuts off a long name, so the steps stay on one row.",
      },
    ],
  },
  {
    name: "BreadcrumbSeparator",
    side: "top",
    text: "The mark between two steps, which screen readers skip.",
    props: [{ name: "$kind", text: "The mark, such as slash or chevron." }],
  },
  {
    name: "BreadcrumbCurrent",
    side: "end",
    at: 0.8,
    text: "The step of the current page. It’s text, because a link to the same page does nothing.",
  },
];

export default function BreadcrumbAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a breadcrumb"
      parts={parts}
      defaultPart="BreadcrumbLink"
      width={292}
    >
      <Breadcrumb
        data-part="Breadcrumb"
        aria-label="Breadcrumb"
        className="mx-auto w-fit px-2.5"
      >
        <BreadcrumbLink data-part="BreadcrumbLink" href="#home">
          <BreadcrumbSlot data-part="BreadcrumbSlot">
            <IconHome aria-hidden />
          </BreadcrumbSlot>
          <BreadcrumbLabel>Home</BreadcrumbLabel>
        </BreadcrumbLink>
        <BreadcrumbLink
          href="#garden"
          separator={<BreadcrumbSeparator data-part="BreadcrumbSeparator" />}
        >
          Garden
        </BreadcrumbLink>
        <BreadcrumbCurrent data-part="BreadcrumbCurrent" separator>
          <BreadcrumbSlot>
            <IconScissors aria-hidden />
          </BreadcrumbSlot>
          <BreadcrumbLabel data-part="BreadcrumbLabel">Shears</BreadcrumbLabel>
        </BreadcrumbCurrent>
      </Breadcrumb>
    </Anatomy>
  );
}
