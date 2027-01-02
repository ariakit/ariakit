/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/toc.ariakit.react";
import {
  Toc,
  TocItem,
  TocLabel,
  TocLink,
  TocLinkGuide,
  TocList,
} from "@ariakit/ui/components/toc.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Toc",
    side: "end",
    at: 0.1,
    text: "The navigation around the links. It marks the link of the section that people read.",
    props: [
      { name: "label", text: "Adds the TocLabel." },
      { name: "bar", text: "Whether a bar covers the sections in view." },
      { name: "$guide", text: "The bends of the line: smooth or diagonal." },
      { name: "ordered", text: "Numbers the rows." },
      {
        name: "onCurrentChange",
        text: "Runs when another link is the current one.",
      },
    ],
  },
  {
    name: "TocLabel",
    side: "start",
    text: "The title above the links, which names the navigation.",
  },
  {
    name: "TocLink",
    side: "end",
    text: "A link to a heading. It adds its list item and its piece of the guide.",
    props: [{ name: "href", text: "A hash with the id of the heading." }],
  },
  {
    name: "TocLinkGuide",
    side: "start",
    text: "The piece of the line beside one link.",
    props: [{ name: "$edge", text: "The color of the line." }],
  },
  {
    name: "TocItem",
    side: "end",
    at: 0.35,
    text: "A list item with a link and the links below it. Without nested links, leave it out.",
  },
  {
    name: "TocList",
    side: "start",
    text: "The nested links. The list of the first level is there without it.",
  },
];

export default function TocAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a table of contents"
      parts={parts}
      defaultPart="TocLink"
      width={208}
    >
      <Toc
        data-part="Toc"
        label={<TocLabel data-part="TocLabel">On this page</TocLabel>}
      >
        <TocLink
          data-part="TocLink"
          href="#toc-anatomy-overview"
          guide={<TocLinkGuide data-part="TocLinkGuide" />}
        >
          Overview
        </TocLink>
        <TocItem data-part="TocItem">
          <TocLink href="#toc-anatomy-usage">Usage</TocLink>
          <TocList data-part="TocList">
            <TocLink href="#toc-anatomy-example">Example</TocLink>
            <TocLink href="#toc-anatomy-groups">Groups</TocLink>
          </TocList>
        </TocItem>
        <TocLink href="#toc-anatomy-accessibility">Accessibility</TocLink>
      </Toc>
    </Anatomy>
  );
}
