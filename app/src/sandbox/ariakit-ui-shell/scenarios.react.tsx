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
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellMainHeader,
  ShellContent,
  ShellPopout,
  ShellFeature,
  ShellWide,
  ShellFull,
  ShellFooter,
  ShellStart,
  ShellHeader,
  ShellEnd,
  ShellMainIntro,
  ShellMain,
  ShellMainBody,
  ShellSidebar,
  ShellSidebarBody,
  ShellSidebarFooter,
  ShellSidebarHeader,
} from "@ariakit/ui/components/shell.ariakit.react";
import { useId, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";

interface ScenarioProps {
  controls: ReactNode;
}

type Seam = "border" | "dashed" | "none";

function isSeam(value: string): value is Seam {
  return ["border", "dashed", "none"].includes(value);
}

// The default option leaves the size unset, so main takes the default variant.
type MainSize = "default" | "auto" | "sm" | "md" | "lg";

function isMainSize(value: string): value is MainSize {
  return ["default", "auto", "sm", "md", "lg"].includes(value);
}

type MainMinSize = "md" | "lg";

function isMainMinSize(value: string): value is MainMinSize {
  return ["md", "lg"].includes(value);
}

/**
 * A reading page whose controls set the size of main and the text of a part.
 */
export function ReadingScenario({ controls }: ScenarioProps) {
  const [size, setSize] = useState<MainSize>("auto");
  const [minSize, setMinSize] = useState<MainMinSize>("md");
  const [wider, setWider] = useState(false);
  const [smallerIntro, setSmallerIntro] = useState(false);
  return (
    <Shell>
      <ShellHeader>
        <ShellStart>
          <span>Site header</span>
        </ShellStart>
        <ShellEnd>{controls}</ShellEnd>
      </ShellHeader>
      <ShellMain
        $size={size === "default" ? undefined : size}
        $minSize={minSize}
        $maxWidth={wider ? "50rem" : undefined}
      >
        <ShellMainHeader>
          <div>Page header</div>
        </ShellMainHeader>
        <ShellMainIntro className={smallerIntro ? "text-xs" : undefined}>
          <Prose>
            <p>Intro prose</p>
          </Prose>
        </ShellMainIntro>
        <ShellMainBody>
          <div className="flex flex-wrap items-center gap-4">
            <label>
              Main size{" "}
              <select
                value={size}
                onChange={(event) => {
                  const { value } = event.currentTarget;
                  if (isMainSize(value)) {
                    setSize(value);
                  }
                }}
              >
                <option value="default">default</option>
                <option value="auto">auto</option>
                <option value="sm">sm</option>
                <option value="md">md</option>
                <option value="lg">lg</option>
              </select>
            </label>
            <label>
              Main minimum size{" "}
              <select
                value={minSize}
                onChange={(event) => {
                  const { value } = event.currentTarget;
                  if (isMainMinSize(value)) {
                    setMinSize(value);
                  }
                }}
              >
                <option value="md">md</option>
                <option value="lg">lg</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                tabIndex={0}
                checked={wider}
                onChange={(event) => setWider(event.currentTarget.checked)}
              />{" "}
              Wider column
            </label>
            <label>
              <input
                type="checkbox"
                tabIndex={0}
                checked={smallerIntro}
                onChange={(event) =>
                  setSmallerIntro(event.currentTarget.checked)
                }
              />{" "}
              Smaller intro
            </label>
          </div>
          <Prose>
            <p>Body prose</p>
          </Prose>
          <p>Plain text</p>
          <Button>Unsized button</Button>
          <div className="text-xs">
            <Prose>
              <p>Prose in smaller text</p>
            </Prose>
          </div>
          <Prose className="text-sm/relaxed">
            <p>Prose with its own size</p>
          </Prose>
          {/* Each panel takes its content height, so one capture holds all three
              within the screenshot size limit. The first two mains keep the
              shell's text, so their Prose shows whether the size of the outer
              main stops at the nested shell. */}
          <Shell className="min-h-0!">
            <ShellHeader>
              <ShellStart>
                <span>Automatic panel header</span>
              </ShellStart>
            </ShellHeader>
            <ShellMain $size="auto">
              <ShellMainBody>
                <Prose>
                  <p>Automatic panel prose</p>
                </Prose>
              </ShellMainBody>
            </ShellMain>
          </Shell>
          <Shell $size="lg" className="min-h-0!">
            <ShellHeader>
              <ShellStart>
                <span>Large panel header</span>
              </ShellStart>
            </ShellHeader>
            <ShellMain $size="auto">
              <ShellMainBody>
                <Prose>
                  <p>Large panel prose</p>
                </Prose>
              </ShellMainBody>
            </ShellMain>
          </Shell>
          <Shell className="min-h-0!">
            <ShellHeader>
              <ShellStart>
                <span>Sized panel header</span>
              </ShellStart>
            </ShellHeader>
            <ShellMain $size="lg">
              <ShellMainBody>
                <Prose>
                  <p>Sized panel prose</p>
                </Prose>
              </ShellMainBody>
            </ShellMain>
          </Shell>
        </ShellMainBody>
      </ShellMain>
    </Shell>
  );
}

export function GeometryScenario({ controls }: ScenarioProps) {
  const [startOpen, setStartOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [unbounded, setUnbounded] = useState(false);
  const [compactGutter, setCompactGutter] = useState(false);
  const [flushGutter, setFlushGutter] = useState(false);
  const [widePadding, setWidePadding] = useState(false);
  const [largeHeader, setLargeHeader] = useState(false);
  const [wideNavigation, setWideNavigation] = useState(false);
  const [seams, setSeams] = useState(true);
  const [inheritSeams, setInheritSeams] = useState(false);
  const [customSidebarColor, setCustomSidebarColor] = useState(false);
  const [sidebarDirection, setSidebarDirection] = useState("inherit");
  const [seam, setSeam] = useState<Seam>("border");
  const [selection, setSelection] = useState("No section selected");
  const startId = useId();
  const endId = useId();
  const gutter = flushGutter ? 0 : compactGutter ? 2 : undefined;
  // A seam of no type draws no edge, like seams that are off. Bars draw 1px
  // edges, so the sidebars do too.
  const border =
    !seams || seam === "none" ? false : inheritSeams ? "inherit" : true;
  const borderType = seam === "dashed" ? "dashed" : undefined;
  return (
    <Shell
      $size="md"
      $duration={600}
      $border={inheritSeams ? 3 : undefined}
      $edge={inheritSeams ? "brand" : undefined}
    >
      <ShellHeader
        $p={largeHeader ? 4 : 3}
        $px={widePadding ? 12 : undefined}
        $border={border}
        $borderType={borderType}
      >
        <ShellStart>
          <span>Layout details</span>
        </ShellStart>
        <ShellEnd>{controls}</ShellEnd>
      </ShellHeader>
      <ShellSidebar
        id={startId}
        aria-label="Layout navigation"
        aria-describedby="navigation-description"
        landmark="nav"
        title="Navigation body"
        className="layout-navigation"
        dir={sidebarDirection === "inherit" ? undefined : sidebarDirection}
        $edge={customSidebarColor ? "var(--sidebar-edge)" : undefined}
        $edgeRaw={customSidebarColor}
        style={
          customSidebarColor
            ? ({ "--sidebar-edge": "rgb(180 40 80)" } as CSSProperties)
            : undefined
        }
        open={startOpen}
        $width={wideNavigation ? "lg" : "sm"}
        $p={3}
        $border={border}
        $borderType={borderType}
        onClick={() => setSelection("Navigation selected")}
      >
        <ShellSidebarBody $p="none">
          <a href="#layout-content" tabIndex={0}>
            Layout section
          </a>
        </ShellSidebarBody>
      </ShellSidebar>
      <ShellMain>
        <ShellMainIntro
          $maxWidth={unbounded ? "100%" : 160}
          $p={gutter}
          aria-label="Page introduction"
          className="py-8"
        >
          <h1>Columns and frames</h1>
          <p id="navigation-description">Select a section in the navigation.</p>
        </ShellMainIntro>
        <ShellMainBody $maxWidth={unbounded ? "100%" : 160} $p={gutter}>
          <div id="layout-content" className="grid gap-4">
            <fieldset className="flex flex-wrap gap-4">
              <legend>Layout options</legend>
              <Button
                aria-expanded={startOpen}
                aria-controls={startId}
                onClick={() => setStartOpen(!startOpen)}
              >
                Toggle layout navigation
              </Button>
              <Button
                aria-expanded={endOpen}
                aria-controls={endId}
                onClick={() => setEndOpen(!endOpen)}
              >
                Toggle layout contents
              </Button>
              <label>
                <input
                  type="checkbox"
                  checked={unbounded}
                  onChange={(event) =>
                    setUnbounded(event.currentTarget.checked)
                  }
                />{" "}
                Unbounded content
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={compactGutter}
                  onChange={(event) =>
                    setCompactGutter(event.currentTarget.checked)
                  }
                />{" "}
                Compact gutter
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={flushGutter}
                  onChange={(event) =>
                    setFlushGutter(event.currentTarget.checked)
                  }
                />{" "}
                Flush gutter
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={widePadding}
                  onChange={(event) =>
                    setWidePadding(event.currentTarget.checked)
                  }
                />{" "}
                Wide bar padding
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={largeHeader}
                  onChange={(event) =>
                    setLargeHeader(event.currentTarget.checked)
                  }
                />{" "}
                Large header
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={wideNavigation}
                  onChange={(event) =>
                    setWideNavigation(event.currentTarget.checked)
                  }
                />{" "}
                Wide navigation
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={seams}
                  onChange={(event) => setSeams(event.currentTarget.checked)}
                />{" "}
                Show seams
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={inheritSeams}
                  onChange={(event) =>
                    setInheritSeams(event.currentTarget.checked)
                  }
                />{" "}
                Inherit seams
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={customSidebarColor}
                  onChange={(event) =>
                    setCustomSidebarColor(event.currentTarget.checked)
                  }
                />{" "}
                Custom sidebar color
              </label>
              <label>
                Sidebar text direction{" "}
                <select
                  value={sidebarDirection}
                  onChange={(event) =>
                    setSidebarDirection(event.currentTarget.value)
                  }
                >
                  <option value="inherit">Inherit</option>
                  <option value="ltr">Left to right</option>
                  <option value="rtl">Right to left</option>
                </select>
              </label>
              <label>
                Seam type{" "}
                <select
                  value={seam}
                  onChange={(event) => {
                    if (isSeam(event.currentTarget.value)) {
                      setSeam(event.currentTarget.value);
                    }
                  }}
                >
                  <option value="border">Border</option>
                  <option value="dashed">Dashed</option>
                  <option value="none">None</option>
                </select>
              </label>
            </fieldset>
            <output>{selection}</output>
          </div>
          <Frame $rounded="8px" $p={2} aria-label="Inset frame">
            Inset frame
          </Frame>
          <ShellContent aria-label="Content band">
            <p>Content text</p>
          </ShellContent>
          <ShellPopout $py={4} aria-label="Popout band">
            <p>Popout text</p>
            <ShellContent>
              <p>Content inside popout</p>
            </ShellContent>
          </ShellPopout>
          <ShellFeature $py={4} aria-label="Feature band">
            <p>Feature text</p>
            <ShellContent>
              <p>Content inside feature</p>
            </ShellContent>
          </ShellFeature>
          <ShellWide $py={4} aria-label="Wide band">
            <p>Wide text</p>
            <ShellContent>
              <p>Content inside wide</p>
            </ShellContent>
          </ShellWide>
          <ShellFull $py={4} aria-label="Full band">
            <p>Full text</p>
            <ShellContent>
              <p>Content inside full</p>
            </ShellContent>
            <ShellPopout aria-label="Nested popout band">
              <p>Nested popout text</p>
            </ShellPopout>
            <ShellFeature aria-label="Nested feature band">
              <p>Nested feature text</p>
            </ShellFeature>
            <ShellWide aria-label="Nested wide band">
              <p>Nested wide text</p>
            </ShellWide>
            <table className="w-[1200px]">
              <caption>Wide data table</caption>
              <tbody>
                <tr>
                  <td>Wide content must not resize the text column.</td>
                </tr>
              </tbody>
            </table>
          </ShellFull>
          {/* One Prose can hold an article with bands, such as code blocks in
              popouts. */}
          <Prose aria-label="Prose with bands">
            <p>Prose text</p>
            <ShellPopout aria-label="Prose popout band">
              <p>Prose popout text</p>
            </ShellPopout>
            <ShellFeature aria-label="Prose feature band">
              <p>Prose feature text</p>
            </ShellFeature>
            <ShellWide aria-label="Prose wide band">
              <p>Prose wide text</p>
            </ShellWide>
            <ShellFull aria-label="Prose full band">
              <p>Prose full text</p>
            </ShellFull>
          </Prose>
          <div className="h-[1000px]">
            <p>Scroll to see the contents below the introduction.</p>
          </div>
          <ShellFull aria-label="Flush band">
            <Frame
              $rounded="8px"
              $p={6}
              $layer="brand"
              aria-label="Flush frame"
            >
              A band at the shell edge
            </Frame>
          </ShellFull>
        </ShellMainBody>
      </ShellMain>
      <ShellSidebar
        id={endId}
        dir={sidebarDirection === "inherit" ? undefined : sidebarDirection}
        $side="end"
        $width="xs"
        data-open={endOpen ? "" : undefined}
        $from="body"
        $show
        $border={border}
        $borderType={borderType}
        landmark="nav"
        aria-label="Layout contents"
      >
        <ShellSidebarBody>
          <a href="#layout-content" tabIndex={0}>
            Contents section
          </a>
        </ShellSidebarBody>
      </ShellSidebar>
      <ShellFooter
        $px={widePadding ? 12 : undefined}
        $border={border}
        $borderType={borderType}
      >
        <ShellStart>
          <span>Layout footer</span>
        </ShellStart>
      </ShellFooter>
    </Shell>
  );
}

export function NestedScenario({ controls }: ScenarioProps) {
  const [largeHeader, setLargeHeader] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [updates, setUpdates] = useState(0);
  return (
    <>
      <Shell id="outer-shell" $size="md">
        <ShellHeader $p={2}>
          <ShellStart>
            <span>Outer header</span>
          </ShellStart>
          <ShellEnd>{controls}</ShellEnd>
        </ShellHeader>
        <ShellSidebar
          $width="xs"
          $show
          aria-label="Outer navigation"
          landmark="nav"
        >
          <ShellSidebarBody>
            <a href="#nested-content" tabIndex={0}>
              Outer section
            </a>
          </ShellSidebarBody>
        </ShellSidebar>
        <ShellMain>
          <ShellMainBody $p={0}>
            <div className="h-40">Outer introduction</div>
            <Shell id="middle-shell" $size="md">
              <ShellHeader $p={largeHeader ? 4 : 3}>
                <ShellStart>
                  <span>Middle header</span>
                </ShellStart>
              </ShellHeader>
              <ShellSidebar
                $width="sm"
                $show
                aria-label="Middle navigation"
                landmark="nav"
              >
                <ShellSidebarBody>
                  <a href="#nested-content" tabIndex={0}>
                    Middle section
                  </a>
                </ShellSidebarBody>
              </ShellSidebar>
              <ShellMain>
                <ShellMainBody $p={0}>
                  <div className="h-40">Middle introduction</div>
                  <Shell id="inner-shell" $size="md">
                    <ShellHeader $p={4}>
                      <ShellStart>
                        <span>Inner header</span>
                      </ShellStart>
                    </ShellHeader>
                    <ShellSidebar
                      $width="xs"
                      $show
                      aria-label="Inner navigation"
                      landmark="nav"
                    >
                      <ShellSidebarBody>
                        <a href="#nested-content" tabIndex={0}>
                          Inner section
                        </a>
                      </ShellSidebarBody>
                    </ShellSidebar>
                    <ShellMain>
                      <ShellMainBody>
                        <div id="nested-content" className="grid gap-4">
                          <label>
                            <input
                              type="checkbox"
                              checked={largeHeader}
                              onChange={(event) =>
                                setLargeHeader(event.currentTarget.checked)
                              }
                            />{" "}
                            Taller middle header
                          </label>
                          <Button onClick={() => setOverlay(true)}>
                            Open overlay
                          </Button>
                          <Button onClick={() => setUpdates(updates + 1)}>
                            Add update
                          </Button>
                          <p aria-live="polite">Updates: {updates}</p>
                          {Array.from({ length: updates }, (_, index) => (
                            <p key={index}>
                              Update {index + 1} added to the page.
                            </p>
                          ))}
                        </div>
                        <div className="h-[1200px]">Inner content</div>
                      </ShellMainBody>
                    </ShellMain>
                  </Shell>
                  <div className="h-[1000px]">After the inner shell</div>
                </ShellMainBody>
              </ShellMain>
            </Shell>
            <div className="h-[1000px]">After the middle shell</div>
          </ShellMainBody>
        </ShellMain>
      </Shell>
      {overlay &&
        createPortal(
          <div
            role="dialog"
            aria-label="Shell overlay"
            className="fixed inset-0 flex items-center justify-center bg-white"
          >
            <Button onClick={() => setOverlay(false)}>Close overlay</Button>
          </div>,
          document.body,
        )}
    </>
  );
}

/**
 * An app window over a wallpaper. The start sidebar is transparent, so the
 * wallpaper shows through all of its parts. The end sidebar paints a lighter
 * layer, and its header and footer show that same surface. Both sidebars stack
 * above main: the ring of the panel in main reaches into the start sidebar
 * column, and main runs under the end sidebar.
 */
export function TransparentScenario({ controls }: ScenarioProps) {
  return (
    // No layer paints the gradient, so a part that paints its own layer shows
    // as a solid block over it. The sandbox styles are in the stylesheet of
    // every app page, so the scenario reuses utilities from other sandboxes.
    <div className="min-h-dvh bg-linear-to-b from-sky-500/40 to-rose-500/40">
      <Shell $size="md">
        <ShellHeader>
          <ShellStart>Transparent sidebar</ShellStart>
          <ShellEnd>{controls}</ShellEnd>
        </ShellHeader>
        <ShellSidebar
          $width="xs"
          $show
          $layer="transparent"
          $border={false}
          aria-label="Workspace"
          landmark="nav"
        >
          <ShellSidebarHeader $border={false}>Workspace</ShellSidebarHeader>
          <ShellSidebarBody>
            <ul className="grid gap-2">
              <li>
                <a href="#transparent-panel" tabIndex={0}>
                  Home
                </a>
              </li>
              <li>
                <a href="#transparent-panel" tabIndex={0}>
                  Projects
                </a>
              </li>
            </ul>
          </ShellSidebarBody>
          <ShellSidebarFooter>Workspace footer</ShellSidebarFooter>
        </ShellSidebar>
        <ShellMain $size="auto">
          {/* A direct child of main, unlike the main body, doesn't clip its
              ring at the edges of main. */}
          <Frame
            id="transparent-panel"
            $lighten
            $border={3}
            $borderType="ring"
            $edge="brand"
            $edgeRaw
            $rounded="xl"
            $p={3}
            className="col-span-full h-[1000px]"
          >
            A panel whose ring reaches into the start sidebar column
          </Frame>
        </ShellMain>
        <ShellSidebar
          $side="end"
          $width="xs"
          $show
          $lighten
          aria-label="Details"
          landmark="aside"
        >
          <ShellSidebarHeader>Details</ShellSidebarHeader>
          <ShellSidebarBody>Painted sidebar body</ShellSidebarBody>
          <ShellSidebarFooter>Details footer</ShellSidebarFooter>
        </ShellSidebar>
      </Shell>
    </div>
  );
}
