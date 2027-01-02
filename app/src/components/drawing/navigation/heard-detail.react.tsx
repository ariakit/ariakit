/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkContent,
  NavLinkDescription,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { IconSettings, IconSettingsFilled } from "@tabler/icons-react";
import { cx } from "clava";
import { useState } from "react";
import type { ReactNode } from "react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";
import type { Heard } from "../heard.ts";

interface LinkItem {
  id: string;
  /** What a screen reader reads for the link when it's the current one. */
  longest: Heard;
  label?: string;
  content: ReactNode;
  /** Replaces the content while the link is current. */
  currentContent?: ReactNode;
  note: ReactNode;
}

const links: LinkItem[] = [
  {
    id: "files",
    longest: { name: "Files", role: "link", states: ["current page"] },
    content: <NavLinkLabel>Files</NavLinkLabel>,
    note: (
      <>
        <Code>currentUrl</Code> is the URL of the page. The link that goes there
        gets <Code>aria-current</Code>, and its look follows.
      </>
    ),
  },
  {
    id: "inbox",
    longest: { name: "Inbox 3", role: "link", states: ["current page"] },
    content: (
      <>
        <NavLinkLabel>Inbox</NavLinkLabel>
        <NavSlot $kind="box">
          <Badge $round>3</Badge>
        </NavSlot>
      </>
    ),
    note: "A badge in the link is a part of its name.",
  },
  {
    id: "buttons",
    longest: {
      name: "Buttons",
      role: "link",
      states: ["current page", "24 examples"],
    },
    content: (
      <NavLinkContent>
        <NavLinkLabel>Buttons</NavLinkLabel>
        <NavLinkDescription>24 examples</NavLinkDescription>
      </NavLinkContent>
    ),
    note: (
      <>
        A <Code>NavLinkDescription</Code> isn’t a part of the name. So put a
        detail there to keep the name short.
      </>
    ),
  },
  {
    id: "settings",
    longest: { name: "Settings", role: "link", states: ["current page"] },
    label: "Settings",
    content: (
      <NavSlot>
        <IconSettings aria-hidden />
      </NavSlot>
    ),
    currentContent: (
      <NavSlot>
        <IconSettingsFilled aria-hidden />
      </NavSlot>
    ),
    note: (
      <>
        <Code>aria-label</Code> is the name of a link with only an icon.
      </>
    ),
  },
];

function getHref(id: string) {
  return `#nav-drawing-${id}`;
}

interface NavRowProps {
  link: LinkItem;
  currentUrl: string;
  onCurrentChange: (url: string) => void;
}

function NavRow({ link, currentUrl, onCurrentChange }: NavRowProps) {
  const href = getHref(link.id);
  const currentContent = link.currentContent ?? link.content;
  const element = (
    <Nav
      // The page has landmarks of its own, and the links are in the list of the
      // drawing.
      landmark={false}
      list={false}
      // The link is always in view, and the page has to stay in place.
      scrollToCurrent={false}
      $p="none"
      className={cx(!link.label && "w-full")}
    >
      <NavLink
        item={false}
        href={href}
        currentUrl={currentUrl}
        aria-label={link.label}
        onClick={(event) => {
          // The link has no page to open.
          event.preventDefault();
          onCurrentChange(href);
        }}
      >
        {href === currentUrl ? currentContent : link.content}
      </NavLink>
    </Nav>
  );
  return (
    <HeardRow element={element} selector="a" longest={link.longest}>
      {link.note}
    </HeardRow>
  );
}

export default function NavHeardDetail() {
  const [currentUrl, setCurrentUrl] = useState(getHref("files"));
  return (
    <HeardRows label="What a screen reader reads for four links" width="10rem">
      {links.map((link) => (
        <NavRow
          key={link.id}
          link={link}
          currentUrl={currentUrl}
          onCurrentChange={setCurrentUrl}
        />
      ))}
    </HeardRows>
  );
}
