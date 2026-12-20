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
import {
  Shell,
  ShellFooter,
  ShellHeader,
  ShellStart,
  ShellEnd,
  ShellMain,
  ShellMainBody,
  ShellMainHeader,
  ShellMainIntro,
  ShellSidebar,
  ShellSidebarBody,
  ShellSidebarFooter,
  ShellSidebarHeader,
} from "@ariakit/ui/components/shell.ariakit.react";
import { useState } from "react";
import type { ReactNode } from "react";

const starts = ["default", "main", "intro", "body"] as const;
type Start = (typeof starts)[number];
const visibilityValues = {
  default: undefined,
  always: true,
  never: false,
  "5xl": "5xl",
  "max-5xl": "max-5xl",
} as const;
type Visibility = keyof typeof visibilityValues;

function isStart(value: string): value is Start {
  return starts.some((start) => start === value);
}

function isVisibility(value: string): value is Visibility {
  return Object.hasOwn(visibilityValues, value);
}

interface VisibilitySelectProps {
  children: ReactNode;
  value: Visibility;
  onChange: (value: Visibility) => void;
}

function VisibilitySelect({
  children,
  value,
  onChange,
}: VisibilitySelectProps) {
  return (
    <label>
      {children}{" "}
      <select
        value={value}
        onChange={(event) => {
          if (isVisibility(event.currentTarget.value)) {
            onChange(event.currentTarget.value);
          }
        }}
      >
        <option value="default">Default</option>
        <option value="always">Always</option>
        <option value="never">Never</option>
        <option value="5xl">At least 5xl</option>
        <option value="max-5xl">Below 5xl</option>
      </select>
    </label>
  );
}

export function PartsScenario({ controls }: { controls: ReactNode }) {
  const [sizePane, setSizePane] = useState(false);
  return (
    // A scrolling pane with size containment holds the shell instead of the
    // page, like an app embedded in a fixed-height panel.
    <div
      className={
        sizePane ? "@container-size h-[40rem] overflow-auto" : "contents"
      }
    >
      <PartsShell
        controls={controls}
        sizePane={sizePane}
        setSizePane={setSizePane}
      />
    </div>
  );
}

interface PartsShellProps {
  controls: ReactNode;
  sizePane: boolean;
  setSizePane: (sizePane: boolean) => void;
}

function PartsShell({ controls, sizePane, setSizePane }: PartsShellProps) {
  const [textSize, setTextSize] = useState("");
  const [spacingGutter, setSpacingGutter] = useState(false);
  const [blockPadding, setBlockPadding] = useState("gutter");
  const [introBlockPadding, setIntroBlockPadding] = useState("auto");
  const [introTargets, setIntroTargets] = useState(false);
  const [introOnly, setIntroOnly] = useState(false);
  const [from, setFrom] = useState<Start>("intro");
  const [endOpen, setEndOpen] = useState(true);
  const [startVisibility, setStartVisibility] = useState<Visibility>("always");
  const [endVisibility, setEndVisibility] = useState<Visibility>("default");
  const [secondStart, setSecondStart] = useState(false);
  const [secondEnd, setSecondEnd] = useState(false);
  const [secondEndFrom, setSecondEndFrom] = useState<Start>("body");
  const [secondEndOpen, setSecondEndOpen] = useState(true);
  const [endSticky, setEndSticky] = useState(true);
  const [stickyFooter, setStickyFooter] = useState(false);
  const [longFooterNote, setLongFooterNote] = useState(false);
  const [footerActions, setFooterActions] = useState(false);
  const footerMenu = ak.usePopoverStore();
  const [showHeader, setShowHeader] = useState(true);
  const [visibility, setVisibility] = useState<Visibility>("default");
  const [showIntro, setShowIntro] = useState(true);
  const [showGlobalHeader, setShowGlobalHeader] = useState(true);
  const [sticky, setSticky] = useState(true);
  const [compact, setCompact] = useState(false);
  const [noGlobalBorder, setNoGlobalBorder] = useState(false);
  const [unbounded, setUnbounded] = useState(false);
  const [localPadding, setLocalPadding] = useState(false);
  const [introMaxWidth, setIntroMaxWidth] = useState("");
  const [narrowShell, setNarrowShell] = useState(false);
  const [nestedHeaders, setNestedHeaders] = useState(false);
  const [tallerNestedHeader, setTallerNestedHeader] = useState(false);
  const space = compact ? 2 : undefined;
  return (
    <Shell $size="md" className={narrowShell ? "max-w-[60rem]" : undefined}>
      {showGlobalHeader && (
        <ShellHeader $border={!noGlobalBorder}>
          <ShellStart>Shell parts</ShellStart>
          <ShellEnd>{controls}</ShellEnd>
        </ShellHeader>
      )}
      <ShellSidebar
        $width="xs"
        $show={visibilityValues[startVisibility]}
        aria-label="Part navigation"
        landmark="nav"
      >
        <ShellSidebarHeader $p={space} $border={5} className={textSize}>
          Navigation
        </ShellSidebarHeader>
        <ShellSidebarBody>
          <ol>
            {Array.from({ length: 60 }, (_, index) => (
              <li key={index} className="py-2">
                <a href="#part-content">Section {index + 1}</a>
              </li>
            ))}
          </ol>
        </ShellSidebarBody>
        <ShellSidebarFooter>Navigation footer</ShellSidebarFooter>
      </ShellSidebar>
      {secondStart && (
        <ShellSidebar
          $width="xs"
          $show={visibilityValues[startVisibility]}
          aria-label="More navigation"
          landmark="nav"
        >
          <ShellSidebarBody>More navigation</ShellSidebarBody>
        </ShellSidebar>
      )}
      <ShellMain
        $p={spacingGutter ? 3 : "var(--page-gutter)"}
        $py={blockPadding === "10" ? 10 : blockPadding}
        $maxWidth={unbounded ? "100%" : 120}
        className="[--page-gutter:1rem] @5xl/shell:[--page-gutter:2rem]"
      >
        {showHeader && (
          <ShellMainHeader
            className={textSize}
            $show={visibilityValues[visibility]}
            $p={space}
            $sticky={sticky}
            $border
          >
            <div aria-label="Main actions">Page actions</div>
          </ShellMainHeader>
        )}
        {showIntro && (
          <ShellMainIntro
            className={textSize}
            $maxWidth={introMaxWidth || undefined}
            $p={localPadding ? 2 : undefined}
            $py={introBlockPadding === "10" ? 10 : introBlockPadding}
          >
            <h1 id="part-title">Explicit shell parts</h1>
            {introTargets && (
              <>
                <div className="@container">
                  <p id="intro-query-target" className="text-2xl">
                    Query container target
                  </p>
                </div>
                <Shell $size="md">
                  <ShellMain>
                    <ShellMainBody>
                      <p id="intro-shell-target">Nested shell target</p>
                    </ShellMainBody>
                  </ShellMain>
                </Shell>
              </>
            )}
          </ShellMainIntro>
        )}
        <ShellMainBody>
          <section
            id="part-content"
            aria-label="Main content"
            className="grid gap-3"
          >
            {!showGlobalHeader && controls}
            <label>
              Intro maximum width{" "}
              <select
                value={introMaxWidth}
                onChange={(event) =>
                  setIntroMaxWidth(event.currentTarget.value)
                }
              >
                <option value="">Shared</option>
                <option value="50%">Half the part</option>
                <option value="calc(100% - 10rem)">Part minus 10rem</option>
                <option value="min(40rem, 80%)">
                  Smaller of 40rem and 80%
                </option>
                <option value="20rem">20rem</option>
              </select>
            </label>
            <label>
              Local text size{" "}
              <select
                value={textSize}
                onChange={(event) => setTextSize(event.currentTarget.value)}
              >
                <option value="">Default</option>
                <option value="text-sm">Small</option>
                <option value="text-lg">Large</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={spacingGutter}
                onChange={(event) =>
                  setSpacingGutter(event.currentTarget.checked)
                }
              />
              Use spacing gutter
            </label>
            <label>
              Main block padding{" "}
              <select
                value={blockPadding}
                onChange={(event) => setBlockPadding(event.currentTarget.value)}
              >
                <option value="gutter">Gutter</option>
                <option value="none">None</option>
                <option value="10">10 steps</option>
                <option value="2em">2em</option>
              </select>
            </label>
            <label>
              Intro block padding{" "}
              <select
                value={introBlockPadding}
                onChange={(event) =>
                  setIntroBlockPadding(event.currentTarget.value)
                }
              >
                <option value="auto">Auto</option>
                <option value="gutter">Gutter</option>
                <option value="none">None</option>
                <option value="10">10 steps</option>
              </select>
            </label>
            <label>
              End sidebar starts at{" "}
              <select
                value={from}
                onChange={(event) => {
                  if (isStart(event.currentTarget.value)) {
                    setFrom(event.currentTarget.value);
                  }
                }}
              >
                {starts.map((start) => (
                  <option key={start}>{start}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={endOpen}
                onChange={(event) => setEndOpen(event.currentTarget.checked)}
              />{" "}
              Open end sidebar
            </label>
            <label>
              <input
                type="checkbox"
                checked={secondEnd}
                onChange={(event) => setSecondEnd(event.currentTarget.checked)}
              />{" "}
              Second end sidebar
            </label>
            <label>
              Second end sidebar starts at{" "}
              <select
                value={secondEndFrom}
                onChange={(event) => {
                  if (isStart(event.currentTarget.value)) {
                    setSecondEndFrom(event.currentTarget.value);
                  }
                }}
              >
                {starts.map((start) => (
                  <option key={start}>{start}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={secondEndOpen}
                onChange={(event) =>
                  setSecondEndOpen(event.currentTarget.checked)
                }
              />{" "}
              Open second end sidebar
            </label>
            <label>
              <input
                type="checkbox"
                checked={endSticky}
                onChange={(event) => setEndSticky(event.currentTarget.checked)}
              />{" "}
              Sticky end sidebar
            </label>
            <label>
              <input
                type="checkbox"
                checked={stickyFooter}
                onChange={(event) =>
                  setStickyFooter(event.currentTarget.checked)
                }
              />{" "}
              Sticky footer
            </label>
            <label>
              <input
                type="checkbox"
                checked={longFooterNote}
                onChange={(event) =>
                  setLongFooterNote(event.currentTarget.checked)
                }
              />{" "}
              Long footer note
            </label>
            <label>
              <input
                type="checkbox"
                checked={footerActions}
                onChange={(event) =>
                  setFooterActions(event.currentTarget.checked)
                }
              />{" "}
              Footer actions
            </label>
            <label>
              <input
                type="checkbox"
                checked={showGlobalHeader}
                onChange={(event) =>
                  setShowGlobalHeader(event.currentTarget.checked)
                }
              />{" "}
              Global header
            </label>
            <label>
              <input
                type="checkbox"
                checked={showHeader}
                onChange={(event) => setShowHeader(event.currentTarget.checked)}
              />{" "}
              Main header
            </label>
            <VisibilitySelect value={visibility} onChange={setVisibility}>
              Main header visibility
            </VisibilitySelect>
            <label>
              <input
                type="checkbox"
                checked={showIntro}
                onChange={(event) => setShowIntro(event.currentTarget.checked)}
              />{" "}
              Main intro
            </label>
            <label>
              <input
                type="checkbox"
                checked={sticky}
                onChange={(event) => setSticky(event.currentTarget.checked)}
              />{" "}
              Sticky main header
            </label>
            <label>
              <input
                type="checkbox"
                checked={compact}
                onChange={(event) => setCompact(event.currentTarget.checked)}
              />{" "}
              Compact local headers
            </label>
            <label>
              <input
                type="checkbox"
                checked={noGlobalBorder}
                onChange={(event) =>
                  setNoGlobalBorder(event.currentTarget.checked)
                }
              />{" "}
              No global border
            </label>
            <label>
              <input
                type="checkbox"
                checked={unbounded}
                onChange={(event) => setUnbounded(event.currentTarget.checked)}
              />{" "}
              Unbounded content
            </label>
            <label>
              <input
                type="checkbox"
                checked={localPadding}
                onChange={(event) =>
                  setLocalPadding(event.currentTarget.checked)
                }
              />{" "}
              Local intro padding
            </label>
            <label>
              <input
                type="checkbox"
                checked={narrowShell}
                onChange={(event) =>
                  setNarrowShell(event.currentTarget.checked)
                }
              />{" "}
              Narrow shell
            </label>
            <label>
              <input
                type="checkbox"
                checked={sizePane}
                onChange={(event) => setSizePane(event.currentTarget.checked)}
              />{" "}
              Size container pane
            </label>
            <label>
              <input
                type="checkbox"
                checked={nestedHeaders}
                onChange={(event) =>
                  setNestedHeaders(event.currentTarget.checked)
                }
              />
              Nested main headers
            </label>
            {nestedHeaders && (
              <label>
                <input
                  type="checkbox"
                  checked={tallerNestedHeader}
                  onChange={(event) =>
                    setTallerNestedHeader(event.currentTarget.checked)
                  }
                />
                Taller nested main header
              </label>
            )}
            <VisibilitySelect
              value={startVisibility}
              onChange={setStartVisibility}
            >
              Start sidebar visibility
            </VisibilitySelect>
            <VisibilitySelect value={endVisibility} onChange={setEndVisibility}>
              End sidebar visibility
            </VisibilitySelect>
            <label>
              <input
                type="checkbox"
                checked={secondStart}
                onChange={(event) =>
                  setSecondStart(event.currentTarget.checked)
                }
              />{" "}
              Second start sidebar
            </label>
            <label>
              <input
                type="checkbox"
                checked={introTargets}
                onChange={(event) =>
                  setIntroTargets(event.currentTarget.checked)
                }
              />{" "}
              More targets in the intro
            </label>
            <label>
              <input
                type="checkbox"
                checked={introOnly}
                onChange={(event) => setIntroOnly(event.currentTarget.checked)}
              />{" "}
              Intro without a body
            </label>
          </section>
          <Shell id="nested-parts-shell" $size="md" className="mt-4 max-w-3xl">
            <ShellHeader>
              <ShellStart>Nested header</ShellStart>
            </ShellHeader>
            <ShellMain
              $p="var(--nested-gutter)"
              $maxWidth="48rem"
              className="[--nested-gutter:1rem] @5xl/shell:[--nested-gutter:2rem]"
            >
              {nestedHeaders && (
                <ShellMainHeader $p={tallerNestedHeader ? 4 : 2}>
                  <div>Nested actions</div>
                </ShellMainHeader>
              )}
              <ShellMainBody>
                <p>Nested body</p>
                {nestedHeaders && (
                  <Shell id="inner-parts-shell" $size="md">
                    <ShellHeader>
                      <ShellStart>Inner header</ShellStart>
                    </ShellHeader>
                    <ShellMain>
                      <ShellMainHeader $p={4}>
                        <div>Inner actions</div>
                      </ShellMainHeader>
                      <ShellMainBody>
                        <p>Inner body</p>
                        <div className="h-[1200px]" />
                      </ShellMainBody>
                    </ShellMain>
                  </Shell>
                )}
                <div className="h-[1200px]" />
              </ShellMainBody>
            </ShellMain>
          </Shell>
          {introOnly && (
            <Shell id="intro-only-shell" $size="md" className="mt-4 max-w-3xl">
              <ShellMain>
                <ShellMainIntro>
                  <p>Only an intro</p>
                </ShellMainIntro>
              </ShellMain>
            </Shell>
          )}
          <div className="h-[1200px]">After the nested shell</div>
        </ShellMainBody>
      </ShellMain>
      <ShellSidebar
        $side="end"
        $show={visibilityValues[endVisibility]}
        $from={from === "default" ? undefined : from}
        $width="xs"
        $sticky={endSticky}
        open={endOpen}
        aria-label="Part details"
        landmark="aside"
      >
        <ShellSidebarBody>Details start at {from}.</ShellSidebarBody>
      </ShellSidebar>
      {secondEnd && (
        <ShellSidebar
          $side="end"
          $show={visibilityValues[endVisibility]}
          $from={secondEndFrom === "default" ? undefined : secondEndFrom}
          $width="xs"
          open={secondEndOpen}
          aria-label="More details"
          landmark="aside"
        >
          <ShellSidebarBody>
            More details start at {secondEndFrom}.
          </ShellSidebarBody>
        </ShellSidebar>
      )}
      {stickyFooter && (
        <ShellFooter $sticky aria-label="Part footer">
          <ShellStart>
            {longFooterNote
              ? "Part footer with a note that is wider than half of the bar"
              : "Part footer"}
          </ShellStart>
          {footerActions && (
            // A popover in a portal adds an anchor after its disclosure while
            // it is open.
            <ShellEnd
              render={
                <ak.PopoverDisclosure store={footerMenu} render={<div />} />
              }
            >
              Discard or save all of the changes to this part
            </ShellEnd>
          )}
          {footerActions && (
            <ak.Popover store={footerMenu} portal aria-label="Footer actions">
              Choose an action.
            </ak.Popover>
          )}
        </ShellFooter>
      )}
    </Shell>
  );
}
