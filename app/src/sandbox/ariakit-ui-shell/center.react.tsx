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
  Shell,
  ShellContent,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellSidebar,
  ShellSidebarBody,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import type { ReactNode } from "react";
import { useState } from "react";
import { Checkbox } from "./page.react.tsx";

// Enough messages that a toggle that restyles them is easy to notice.
const messages = Array.from({ length: 80 }, (_, index) => (
  <p key={index}>Message {index + 1} in the conversation.</p>
));

interface OuterSpaceParams {
  pageShell: boolean;
  pageSidebarOpen: boolean;
  startOpen: boolean;
  endOpen: boolean;
}

/**
 * The classes that set the space of the open sidebars of the shell that the
 * chat centers on, like an app that knows which sidebars it opened. The start
 * sidebar of the window hides below 48rem, like its default `$show`, so its
 * space starts at the same size.
 */
function getOuterSpace({
  pageShell,
  pageSidebarOpen,
  startOpen,
  endOpen,
}: OuterSpaceParams) {
  if (pageShell) {
    return pageSidebarOpen ? "[--shell-outer-start:12rem]" : undefined;
  }
  const classes = [
    startOpen && "@3xl/shell:[--shell-outer-start:20rem]",
    endOpen && "[--shell-outer-end:10rem]",
  ];
  return classes.filter(Boolean).join(" ") || undefined;
}

/**
 * A chat with its own settings sidebar in a panel of the window shell. With
 * "Center on the outer shell", the chat sets the space of the open window
 * sidebars, so it stays on the center of the window while the sidebars of the
 * window and of the chat open and close. The end sidebar of the window comes
 * after main in the DOM. "Directly inside" renders the chat shell as a direct
 * child of the window shell, without a main around it. "Page shell" puts the
 * panel in the main of a page shell in the window main, so the chat centers on
 * the page shell and its "Page sidebar". "Inner shell" puts the conversation in
 * a plain shell directly inside the chat, which centers it on itself and not on
 * the window.
 */
export function CenterScenario({ controls }: { controls: ReactNode }) {
  const [outer, setOuter] = useState(true);
  const [direct, setDirect] = useState(false);
  const [pageShell, setPageShell] = useState(false);
  const [pageSidebarOpen, setPageSidebarOpen] = useState(true);
  const [startOpen, setStartOpen] = useState(true);
  const [endOpen, setEndOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [chatHeader, setChatHeader] = useState(false);
  const [innerShell, setInnerShell] = useState(false);
  const [slowFolds, setSlowFolds] = useState(false);
  const conversation = (
    <ShellMainBody>
      <div role="group" aria-label="Conversation">
        {messages}
      </div>
    </ShellMainBody>
  );
  const outerSpace = outer
    ? getOuterSpace({
        pageShell: pageShell && !direct,
        pageSidebarOpen,
        startOpen,
        endOpen,
      })
    : undefined;
  const chat = (
    // The inner shell gets a wider box, so its column has room to move off
    // its center. The chat folds with the window, so it takes its timing.
    <Shell
      $maxWidth={innerShell ? "60rem" : "20rem"}
      $duration={slowFolds ? 900 : undefined}
      className={outerSpace}
    >
      {chatHeader && (
        <ShellHeader $sticky={false} aria-label="Chat header">
          <ShellContent role="group" aria-label="Chat header area">
            Chat header area
          </ShellContent>
        </ShellHeader>
      )}
      {innerShell ? (
        <Shell role="group" aria-label="Inner chat shell">
          <ShellMain $size="auto" $maxWidth="20rem">
            {conversation}
          </ShellMain>
        </Shell>
      ) : (
        <ShellMain $size="auto">{conversation}</ShellMain>
      )}
      <ShellSidebar
        landmark="aside"
        aria-label="Settings"
        $side="end"
        open={settingsOpen}
        $show
        $width="sm"
      >
        <ShellSidebarBody>Settings</ShellSidebarBody>
      </ShellSidebar>
    </Shell>
  );
  // A panel in main, like a tab panel. The same space at both sides keeps the
  // chat on the center of the shell of that main.
  const panel = (
    <div
      role="group"
      aria-label="Panel"
      className="col-[main] row-[main-header-start/body-end] m-2"
    >
      {chat}
    </div>
  );
  return (
    <Shell $duration={slowFolds ? 900 : undefined}>
      <ShellHeader>
        <ShellStart className="flex-wrap gap-x-4">
          {controls}
          <Checkbox
            label="Center on the outer shell"
            checked={outer}
            onChange={setOuter}
          />
          <Checkbox
            label="Directly inside"
            checked={direct}
            onChange={setDirect}
          />
          <Checkbox
            label="Page shell"
            checked={pageShell}
            onChange={setPageShell}
          />
          <Checkbox
            label="Page sidebar"
            checked={pageSidebarOpen}
            onChange={setPageSidebarOpen}
          />
          <Checkbox
            label="Start sidebar"
            checked={startOpen}
            onChange={setStartOpen}
          />
          <Checkbox
            label="End sidebar"
            checked={endOpen}
            onChange={setEndOpen}
          />
          <Checkbox
            label="Settings"
            checked={settingsOpen}
            onChange={setSettingsOpen}
          />
          <Checkbox
            label="Chat header"
            checked={chatHeader}
            onChange={setChatHeader}
          />
          <Checkbox
            label="Inner shell"
            checked={innerShell}
            onChange={setInnerShell}
          />
          <Checkbox
            label="Slow window folds"
            checked={slowFolds}
            onChange={setSlowFolds}
          />
        </ShellStart>
      </ShellHeader>
      {/* The default `$show` hides it below 48rem, also while it's open. */}
      <ShellSidebar
        landmark="nav"
        aria-label="Start sidebar"
        open={startOpen}
        $width="lg"
      >
        <ShellSidebarBody>Navigation</ShellSidebarBody>
      </ShellSidebar>
      {direct ? (
        chat
      ) : (
        <ShellMain $size="auto">
          {pageShell ? (
            <div className="col-[main] row-[main-header-start/body-end]">
              <Shell>
                <ShellSidebar
                  landmark="nav"
                  aria-label="Page sidebar"
                  open={pageSidebarOpen}
                  $show
                  $width="sm"
                >
                  <ShellSidebarBody>Sections</ShellSidebarBody>
                </ShellSidebar>
                <ShellMain $size="auto">{panel}</ShellMain>
              </Shell>
            </div>
          ) : (
            panel
          )}
        </ShellMain>
      )}
      <ShellSidebar
        landmark="aside"
        aria-label="End sidebar"
        $side="end"
        open={endOpen}
        $show
        $width="xs"
      >
        <ShellSidebarBody>Details</ShellSidebarBody>
      </ShellSidebar>
    </Shell>
  );
}
