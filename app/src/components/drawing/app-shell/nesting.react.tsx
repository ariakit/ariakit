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
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellSidebar,
  ShellSidebarBody,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { Choice } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Lines, Outline, Tag } from "../marks.react.tsx";
import { getBox, useMeasure } from "../measure.ts";
import { Scaled, TextLines, getPart } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";

type Layout = "flat" | "sidebar" | "banner";
type Part = "outer" | "inner" | "banner" | "header" | "sidebar" | "main";

const WINDOW_WIDTH = 1040;
const WINDOW_HEIGHT = 580;

interface OutlineLine {
  depth: number;
  code: string;
  part?: Part;
  sticks?: boolean;
}

const layouts: Record<
  Layout,
  { label: string; text: string; lines: OutlineLine[] }
> = {
  flat: {
    label: "Bar on top",
    text: "In one shell, the header spans every column. The sidebar starts below it and sticks there.",
    lines: [
      { depth: 0, code: "<Shell>", part: "outer" },
      { depth: 1, code: "<ShellHeader />", part: "header", sticks: true },
      { depth: 1, code: "<ShellSidebar />", part: "sidebar", sticks: true },
      { depth: 1, code: "<ShellMain />", part: "main" },
      { depth: 0, code: "</Shell>" },
    ],
  },
  sidebar: {
    label: "Sidebar on top",
    text: "The header is inside the inner shell, so it only spans that one. Nothing is above the sidebar, and it takes the full height.",
    lines: [
      { depth: 0, code: "<Shell>", part: "outer" },
      { depth: 1, code: "<ShellSidebar />", part: "sidebar", sticks: true },
      { depth: 1, code: "<Shell>", part: "inner" },
      { depth: 2, code: "<ShellHeader />", part: "header", sticks: true },
      { depth: 2, code: "<ShellMain />", part: "main" },
      { depth: 1, code: "</Shell>" },
      { depth: 0, code: "</Shell>" },
    ],
  },
  banner: {
    label: "Banner on top",
    text: "The banner is the header of the outer shell and doesn’t stick, so it scrolls away. The inner header then takes the top of the window.",
    lines: [
      { depth: 0, code: "<Shell>", part: "outer" },
      { depth: 1, code: "<ShellHeader $sticky={false} />", part: "banner" },
      { depth: 1, code: "<Shell>", part: "inner" },
      { depth: 2, code: "<ShellHeader />", part: "header", sticks: true },
      { depth: 2, code: "<ShellSidebar />", part: "sidebar", sticks: true },
      { depth: 2, code: "<ShellMain />", part: "main" },
      { depth: 1, code: "</Shell>" },
      { depth: 0, code: "</Shell>" },
    ],
  },
};

const layoutNames = ["flat", "sidebar", "banner"] as const;

/** The list keeps its height when the layout changes. */
const MAX_LINES = Math.max(
  ...Object.values(layouts).map(({ lines }) => lines.length),
);

function getText(layout: Layout) {
  return `${layouts[layout].text} Click the window, then scroll it to see what sticks.`;
}

const header = (
  <ShellHeader render={<div />} data-part="header">
    <ShellStart>
      <span className="font-semibold">Acme Docs</span>
    </ShellStart>
  </ShellHeader>
);

const sidebar = (
  <ShellSidebar data-part="sidebar" $width="sm">
    <ShellSidebarBody>
      <TextLines lines={6} className="px-2 pt-2" />
    </ShellSidebarBody>
  </ShellSidebar>
);

const main = (
  <ShellMain render={<div />} data-part="main">
    <ShellMainBody>
      <div className="grid gap-7 py-6">
        <p className="text-3xl font-semibold">Installation</p>
        {Array.from({ length: 9 }, (_, index) => (
          <TextLines key={index} lines={index % 2 ? 4 : 3} />
        ))}
      </div>
    </ShellMainBody>
  </ShellMain>
);

/** The three ways to nest a shell, with their content drawn as lines. */
const specimens: Record<Layout, ReactNode> = {
  flat: (
    <Shell $layer="canvas" data-part="outer">
      {header}
      {sidebar}
      {main}
    </Shell>
  ),
  sidebar: (
    <Shell $layer="canvas" data-part="outer">
      {sidebar}
      <Shell data-part="inner">
        {header}
        {main}
      </Shell>
    </Shell>
  ),
  banner: (
    <Shell $layer="canvas" data-part="outer">
      <ShellHeader
        render={<div />}
        data-part="banner"
        $sticky={false}
        $p={1}
        $layer="brand"
      >
        <ShellStart>Version 2 is out</ShellStart>
      </ShellHeader>
      <Shell data-part="inner">
        {header}
        {sidebar}
        {main}
      </Shell>
    </Shell>
  ),
};

export default function NestingFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout>("sidebar");
  const [selected, setSelected] = useState<Part | null>(null);
  const [hovered, setHovered] = useState<Part | null>(null);
  const active = hovered ?? selected;
  const { lines } = layouts[layout];
  const boxes = useMeasure(stageRef, (stage) => {
    if (!windowRef.current) return null;
    const view = getBox(windowRef.current, stage);
    // The parts are as tall as the page, so their boxes end at the window.
    const read = (part: Part) => {
      const element = getPart(stage, part);
      if (!element) return null;
      const box = getBox(element, stage);
      const top = Math.max(box.top, view.top);
      const bottom = Math.min(box.bottom, view.bottom);
      return { ...box, top, height: bottom - top };
    };
    return {
      outer: read("outer"),
      inner: read("inner"),
      active: active && read(active),
    };
  });
  const overlay = (
    <>
      {boxes?.outer && (
        <Lines>
          {boxes.active && (
            <rect
              x={boxes.active.left}
              y={boxes.active.top}
              width={boxes.active.width}
              height={Math.max(0, boxes.active.height)}
              className={
                active === "inner" ? "fill-secondary/12" : "fill-brand/12"
              }
            />
          )}
          <Outline
            box={{
              left: boxes.outer.left - 4,
              top: boxes.outer.top - 4,
              width: boxes.outer.width + 8,
              height: boxes.outer.height + 8,
            }}
          />
          {boxes.inner && <Outline box={boxes.inner} tone="space" />}
        </Lines>
      )}
      {boxes?.inner && (
        <Tag
          x={boxes.inner.left + boxes.inner.width - 6}
          y={boxes.inner.top + boxes.inner.height - 12}
          anchor="end"
        >
          inner Shell
        </Tag>
      )}
    </>
  );
  return (
    <Drawing label="A window with nested shells">
      <DrawingBox className="xl:grid-cols-[19rem_minmax(0,1fr)]">
        <ol
          aria-label="Structure"
          className="grid content-start border-(--ak-edge) py-3 font-mono text-xs max-xl:border-b xl:border-e"
          style={{ gridTemplateRows: `repeat(${MAX_LINES}, 1.75rem)` }}
          onPointerLeave={() => setHovered(null)}
        >
          {lines.map(({ depth, code, part, sticks }, index) => {
            const className =
              "flex h-7 w-full items-center gap-2 pe-3 text-start";
            const style = { paddingInlineStart: `${1 + depth * 1.125}rem` };
            if (!part) {
              return (
                <li
                  key={index}
                  className={cx(className, "ak-ink-60")}
                  style={style}
                >
                  {code}
                </li>
              );
            }
            return (
              <li key={index}>
                <button
                  type="button"
                  aria-pressed={selected === part}
                  className={cx(
                    className,
                    "cursor-pointer -outline-offset-2 outline-brand focus-visible:outline-2",
                    active === part &&
                      (part === "inner" ? "bg-secondary/12" : "bg-brand/12"),
                  )}
                  style={style}
                  // A touch enters and leaves around its press, so only a mouse
                  // shows a part before the press.
                  onPointerEnter={(event) => {
                    if (event.pointerType !== "mouse") return;
                    setHovered(part);
                  }}
                  onClick={() => setSelected(selected === part ? null : part)}
                >
                  {(part === "outer" || part === "inner") && (
                    <span
                      aria-hidden
                      className={cx(
                        "-ms-1 h-3.5 w-0.5",
                        part === "outer" ? "bg-brand" : "bg-secondary",
                      )}
                    />
                  )}
                  <span className="flex-1 truncate">{code}</span>
                  {sticks && <span className="ak-ink-60">sticks</span>}
                </button>
              </li>
            );
          })}
        </ol>
        <Stage ref={stageRef} overlay={overlay}>
          <div className="p-5">
            <Scaled
              key={layout}
              ref={windowRef}
              width={WINDOW_WIDTH}
              height={WINDOW_HEIGHT}
            >
              <div
                role="group"
                aria-label="Scrollable window"
                tabIndex={0}
                className="h-full overflow-y-auto overscroll-contain outline-none scrollbar-thin"
              >
                {specimens[layout]}
              </div>
            </Scaled>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-start xl:grid-cols-[auto_minmax(0,1fr)]">
        <Choice
          label="Layout"
          value={layout}
          options={layoutNames.map((value) => ({
            value,
            label: layouts[value].label,
          }))}
          onChange={(value) => {
            setLayout(value);
            setSelected(null);
          }}
        />
        <DrawingStatus texts={layoutNames.map(getText)}>
          {getText(layout)}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
