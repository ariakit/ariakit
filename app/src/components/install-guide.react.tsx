/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import type { ComponentProps } from "react";
import type { CodeFenceFile } from "#app/components/code-fence.react.tsx";
import { CodeFence } from "#app/components/code-fence.react.tsx";
import type {
  InstallBlock,
  InstallCode,
  InstallPart,
} from "#app/lib/install.ts";
import { ACCOUNT_PATH, newDocumentProps } from "#app/lib/paths.ts";

/** A block whose code is highlighted already, so the browser needs no Shiki. */
export type InstallGuideBlock =
  | Exclude<InstallBlock, InstallCode>
  | { type: "code"; file: CodeFenceFile };

export interface InstallGuidePart extends Omit<InstallPart, "blocks"> {
  blocks: InstallGuideBlock[];
}

interface InstallTextProps {
  children: string;
}

// The two marks that `InstallText` can have, `code` and [a link](/path/).
const inlinePattern = /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)/g;

function InstallText({ children: text }: InstallTextProps) {
  const nodes = [];
  let end = 0;
  for (const match of text.matchAll(inlinePattern)) {
    const [mark, code, label, href] = match;
    nodes.push(text.slice(end, match.index));
    end = match.index + mark.length;
    if (code) {
      nodes.push(<Code key={end}>{code}</Code>);
      continue;
    }
    const external = href?.startsWith("https://");
    nodes.push(
      <Link
        key={end}
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        {...(href === ACCOUNT_PATH && newDocumentProps)}
      >
        {label}
      </Link>,
    );
  }
  nodes.push(text.slice(end));
  return nodes;
}

export interface InstallBlockProps {
  block: InstallGuideBlock;
}

/** One paragraph, list, link, or code block of the install page. */
export function InstallGuideBlock({ block }: InstallBlockProps) {
  if (typeof block === "string") {
    return (
      <p>
        <InstallText>{block}</InstallText>
      </p>
    );
  }
  if (block.type === "code") {
    return <CodeFence kind="code" file={block.file} />;
  }
  if (block.type === "link") {
    return (
      <Button
        $lightnessPush
        className="w-fit"
        render={<a href={block.href}>{block.label}</a>}
      />
    );
  }
  return (
    <List ordered={block.ordered}>
      {block.items.map((item) => (
        <ListItem key={item}>
          <InstallText>{item}</InstallText>
        </ListItem>
      ))}
    </List>
  );
}

/** The title of a card, which is smaller than the one of a section. */
export function InstallCardTitle(props: ComponentProps<"h2">) {
  return <Heading $level={3} render={<h2 />} {...props} />;
}

export interface InstallTabsProps {
  label: string;
  parts: InstallGuidePart[];
}

/** Shows one part at a time, such as the steps of one editor. */
export function InstallTabs({ label, parts }: InstallTabsProps) {
  return (
    <Tabs className="w-full min-w-0" defaultSelectedId={parts[0]?.id}>
      <TabList aria-label={label}>
        {parts.map((part, index) => (
          <Tab key={part.id} id={part.id} separator={!!index}>
            {part.title}
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {parts.map((part) => (
          <TabPanel key={part.id} tabId={part.id}>
            <Prose>
              {part.blocks.map((block, index) => (
                <InstallGuideBlock key={index} block={block} />
              ))}
            </Prose>
          </TabPanel>
        ))}
      </TabPanels>
    </Tabs>
  );
}
