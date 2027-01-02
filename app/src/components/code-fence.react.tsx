/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { CopyButton } from "@ariakit/ui/components/copy-button.ariakit.react";
import { IconChevronUp } from "@tabler/icons-react";
import { useId, useState } from "react";
import type { ReactNode } from "react";
import useLocalStorageState from "use-local-storage-state";
import { appNavLinkProps } from "#app/components/app-navigation.react.tsx";
import { Crosshair, CrosshairBox } from "#app/components/crosshair.react.tsx";
import { FileIcon } from "#app/components/file-icon.react.tsx";
import type { FileIconData } from "#app/lib/file-icons.ts";
import type { CodeBlockProps } from "#app/plus/ui/components/code-block.ariakit.react.tsx";
import {
  CodeBlock,
  CodeBlockCode,
  CodeBlockCollapse,
  CodeBlockPanel,
  CodeBlockTab,
  CodeBlockTabList,
  CodeBlockTitle,
} from "#app/plus/ui/components/code-block.ariakit.react.tsx";

/**
 * The lines that a block shows before people expand it. Most code on the site
 * is shorter, and this many lines fit on the screen of a small laptop.
 */
const MAX_LINES = 28;

/** The code of one fence, highlighted at build time. */
export interface CodeFenceFile {
  title?: string;
  icon?: FileIconData;
  /** The `html` of `highlight`. */
  html: string;
  /** The `text` of `highlight`, which the copy button copies. */
  text: string;
  /** The name of the code when the block has no title to name it. */
  label?: string;
  lineNumbers?: boolean;
  wrap?: boolean;
  prompt?: boolean;
}

/** A command in the words of one package manager. */
export interface CodeFenceCommand {
  packageManager: string;
  icon: FileIconData | undefined;
  html: string;
  text: string;
}

/** `maxLines` replaces the default of 28 lines. */
export type CodeFenceProps =
  | { kind: "code"; file: CodeFenceFile; maxLines?: number }
  | { kind: "tabs"; files: CodeFenceFile[]; maxLines?: number }
  | { kind: "install"; commands: CodeFenceCommand[] };

export interface CodeBoxProps extends CodeBlockProps {
  /**
   * The button at the end of the header. Code without a header has its copy
   * button in its corner instead.
   */
  action?: ReactNode;
}

// A box of its own under the code, which is all button. It shares a line with
// the box of the code.
const collapseBox = (
  <CodeBlockCollapse
    // In forced colors, it draws a line in place of the crosshairs.
    data-crosshair-box
    $rounded="none"
    $forceRounded
    $border={false}
    $lighten={false}
    className="relative min-h-12 w-full items-center justify-center"
  >
    <ButtonLabel>Show fewer lines</ButtonLabel>
    <ButtonSlot>
      <IconChevronUp aria-hidden />
    </ButtonSlot>
    <Crosshair />
  </CodeBlockCollapse>
);

/**
 * A code block in a square box with a crosshair on each corner. The box is the
 * edge of the code, so the block has none. Its header has no line. Code that
 * scrolls fades out under it. Under expanded code, the button that shows fewer
 * lines is a second box. See code-box.css.
 */
export function CodeBox({ action, children, ...props }: CodeBoxProps) {
  return (
    <CrosshairBox data-code-box className="w-full">
      <CodeBlock
        $rounded="none"
        $border={false}
        $p="none"
        collapse={collapseBox}
        {...props}
      >
        {children}
        {action && <div data-code-action>{action}</div>}
      </CodeBlock>
    </CrosshairBox>
  );
}

interface CodeBoxCopyProps {
  value: string;
  label: string;
}

function CodeBoxCopy(props: CodeBoxCopyProps) {
  return <CopyButton $p={1.5} {...props} />;
}

function getCodeProps(file: CodeFenceFile) {
  return {
    // The whole box has one surface, the one of the page.
    $lighten: false,
    html: file.html,
    "aria-label": file.label,
    $lineNumbers: file.lineNumbers,
    $wrap: file.wrap,
    $prompt: file.prompt,
  };
}

// The tabs look like the links of the site: only the selected one has a
// surface.
const tabProps = {
  ...appNavLinkProps,
  $kind: "flat",
  $selectedOffset: false,
  $rounded: "lg",
  $p: 1.5,
} as const;

interface CodeTab {
  id: string;
  label?: string;
  icon?: FileIconData;
  file: CodeFenceFile;
}

interface CodeTabsProps {
  /** Names the list of tabs, such as `Files`. */
  label: string;
  tabs: CodeTab[];
  selectedId?: string;
  setSelectedId: (id: string) => void;
  maxLines?: number;
}

function CodeTabs({
  label,
  tabs,
  selectedId,
  setSelectedId,
  maxLines,
}: CodeTabsProps) {
  // Tab ids are element ids, so each block on the page needs its own.
  const prefix = useId();
  const getTabId = (id?: string) => `${prefix}-${id}`;
  const selected = tabs.find((tab) => tab.id === selectedId) ?? tabs[0];
  return (
    <CodeBox
      selectedId={getTabId(selected?.id)}
      setSelectedId={(tabId) => {
        const tab = tabs.find((tab) => getTabId(tab.id) === tabId);
        if (!tab) return;
        setSelectedId(tab.id);
      }}
      maxLines={maxLines}
      action={
        selected && (
          <CodeBoxCopy
            value={selected.file.text}
            label={`Copy ${selected.label}`}
          />
        )
      }
    >
      <CodeBlockTabList aria-label={label}>
        {tabs.map((tab) => (
          <CodeBlockTab
            key={tab.id}
            id={getTabId(tab.id)}
            icon={tab.icon && <FileIcon icon={tab.icon} />}
            {...tabProps}
          >
            {tab.label}
          </CodeBlockTab>
        ))}
      </CodeBlockTabList>
      {tabs.map((tab) => (
        <CodeBlockPanel
          key={tab.id}
          tabId={getTabId(tab.id)}
          {...getCodeProps(tab.file)}
        />
      ))}
    </CodeBox>
  );
}

function FilesFence({
  files,
  maxLines = MAX_LINES,
}: Extract<CodeFenceProps, { kind: "tabs" }>) {
  const tabs = files.map((file, index) => {
    return { id: `${index}`, label: file.title, icon: file.icon, file };
  });
  const [selectedId, setSelectedId] = useState("0");
  return (
    <CodeTabs
      label="Files"
      tabs={tabs}
      selectedId={selectedId}
      setSelectedId={setSelectedId}
      maxLines={maxLines}
    />
  );
}

function InstallFence({
  commands,
}: Extract<CodeFenceProps, { kind: "install" }>) {
  // All blocks on the site share the choice, and the browser keeps it.
  const [selectedId, setSelectedId] = useLocalStorageState("package-manager", {
    defaultValue: "npm",
  });
  const tabs = commands.map(({ packageManager, icon, html, text }) => {
    const file = { html, text, prompt: true };
    return { id: packageManager, label: packageManager, icon, file };
  });
  return (
    <CodeTabs
      label="Package manager"
      tabs={tabs}
      selectedId={selectedId}
      setSelectedId={setSelectedId}
    />
  );
}

/**
 * Renders a fenced code block of an MDX page as an Ariakit UI code block. The
 * `remarkCodeFences` plugin reads the info string of each fence, highlights its
 * code at build time, and renders this component as an island, so the browser
 * never loads the highlighter.
 */
export function CodeFence(props: CodeFenceProps) {
  if (props.kind === "install") {
    return <InstallFence {...props} />;
  }
  if (props.kind === "tabs") {
    return <FilesFence {...props} />;
  }
  const { file, maxLines = MAX_LINES } = props;
  if (!file.title) {
    return (
      <CodeBox maxLines={maxLines}>
        <CodeBlockCode {...getCodeProps(file)} copy={file.text} />
      </CodeBox>
    );
  }
  return (
    <CodeBox
      maxLines={maxLines}
      title={
        <CodeBlockTitle
          icon={file.icon && <FileIcon icon={file.icon} />}
          {...tabProps}
          // A title isn't one of several files, so it has no surface.
          $selectedPush={false}
        >
          {file.title}
        </CodeBlockTitle>
      }
      action={<CodeBoxCopy value={file.text} label={`Copy ${file.title}`} />}
    >
      <CodeBlockCode {...getCodeProps(file)} />
    </CodeBox>
  );
}
