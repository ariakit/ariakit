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
  Toc,
  TocItem,
  TocLink,
  TocList,
} from "@ariakit/ui/components/toc.ariakit.react";
import type { MouseEvent } from "react";
import { useRef } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Ink, Lines, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, px, useMeasure } from "../measure.ts";
import { TextLines } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";
import { getLine, getScrollTop } from "./line.ts";

interface Section {
  id: string;
  title: string;
  /** How many lines of text the section has. */
  lines: number;
  children?: Section[];
}

const sections: Section[] = [
  { id: "toc-drawing-intro", title: "Intro", lines: 5 },
  { id: "toc-drawing-install", title: "Install", lines: 4 },
  {
    id: "toc-drawing-usage",
    title: "Usage",
    lines: 3,
    children: [
      { id: "toc-drawing-basic", title: "Basic", lines: 6 },
      { id: "toc-drawing-custom", title: "Custom", lines: 7 },
    ],
  },
  { id: "toc-drawing-styles", title: "Styles", lines: 4 },
  { id: "toc-drawing-tests", title: "Tests", lines: 2 },
  { id: "toc-drawing-help", title: "Help", lines: 2 },
];

const allSections = sections.flatMap((section) => [
  section,
  ...(section.children ?? []),
]);

function getArticle(stage: HTMLElement | null) {
  return stage?.querySelector<HTMLElement>("[data-part=article]") ?? null;
}

/** Returns where a click on the link of a heading puts the heading. */
function getBase(article: HTMLElement) {
  const heading = article.querySelector("[id]");
  if (!heading) return 0;
  return Number.parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
}

export default function TocReadingFigure() {
  const stageRef = useRef<HTMLDivElement>(null);

  const drawing = useMeasure(stageRef, (stage) => {
    const article = getArticle(stage);
    const toc = stage.querySelector(".ui-toc");
    const bar = toc?.querySelector(".ui-bar");
    if (!article || !toc || !bar) return null;
    const links = Array.from(toc.querySelectorAll("a"));
    const first = links.findIndex((link) => {
      return link.hasAttribute("data-range-start");
    });
    const last = links.findIndex((link) => link.hasAttribute("data-range-end"));
    const current = links.findIndex((link) => link.ariaCurrent);
    if (first < 0 || last < 0) return null;
    const { top } = getBox(toc, stage);
    const { scrollTop, scrollHeight, clientHeight } = article;
    // The table of contents sets the range of the bar on all of its pieces, and
    // CSS moves it, so this is where the bar is on this frame.
    const style = getComputedStyle(bar);
    const getEdge = (name: string) =>
      top + (Number.parseFloat(style.getPropertyValue(name)) || 0);
    return {
      article: getBox(article, stage),
      toc: getBox(toc, stage),
      rows: {
        top: getEdge("--nav-bar-start"),
        bottom: getEdge("--nav-bar-end"),
      },
      line: getLine({
        scrollTop,
        scrollHeight,
        clientHeight,
        base: getBase(article),
      }),
      base: getBase(article),
      current,
      count: last - first + 1,
      scroll: scrollTop,
      max: scrollHeight - clientHeight,
    };
  });

  // The address of the site isn't about this article, and a link to one of its
  // headings would also scroll the page around the drawing.
  const onLinkClick = (event: MouseEvent, id: string) => {
    const article = getArticle(stageRef.current);
    const heading = article?.querySelector(`#${id}`);
    if (!article || !heading) return;
    event.preventDefault();
    const { scrollTop, scrollHeight, clientHeight } = article;
    article.scrollTo({
      top: getScrollTop({
        top: getBox(heading, article).top + scrollTop,
        scrollHeight,
        clientHeight,
        base: getBase(article),
      }),
    });
  };

  const renderRow = ({ id, title, children }: Section) => {
    const link = (
      <TocLink
        key={id}
        href={`#${id}`}
        onClick={(event) => onLinkClick(event, id)}
      >
        {title}
      </TocLink>
    );
    if (!children) return link;
    return (
      <TocItem key={id}>
        {link}
        <TocList>{children.map(renderRow)}</TocList>
      </TocItem>
    );
  };

  return (
    <Drawing label="An article and its table of contents">
      <DrawingBox>
        <Stage ref={stageRef} overlay={drawing && <Overlay {...drawing} />}>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] gap-7 p-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:gap-20 sm:p-8">
            {/* On a touch screen, the site hides the overflow of an inactive
                drawing, and `Toc` would then follow the page. So the article
                stays a scroll container, and lets touches through to the page.
                See inactive-scroll.react.ts. */}
            <div
              role="group"
              aria-label="Scrollable article"
              data-part="article"
              tabIndex={0}
              className="h-80 overflow-y-auto overscroll-contain rounded-lg px-3 pt-6 pb-4 ring ring-(--ak-edge) scrollbar-thin outline-brand focus-visible:outline-2 motion-safe:scroll-smooth sm:px-5 forced-colors:not-focus-visible:outline-1 data-preview-scroll-lock:pointer-events-none data-preview-scroll-lock:overflow-y-auto!"
            >
              {allSections.map(({ id, title, lines }) => (
                <div key={id} className="grid gap-2 pb-6">
                  {/* The shell of the site sets the scroll margin of each
                      heading, and its rule is stronger than a class. */}
                  <p
                    id={id}
                    className="font-semibold sm:text-lg"
                    style={{ scrollMarginTop: "1.5rem" }}
                  >
                    {title}
                  </p>
                  <TextLines
                    lines={lines}
                    className="forced-color-adjust-none"
                  />
                </div>
              ))}
            </div>
            <Toc landmark={false} $p="none" className="self-center">
              {sections.map(renderRow)}
            </Toc>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Scrolled"
          min={0}
          max={Math.round(drawing?.max ?? 700)}
          value={drawing?.scroll ?? 0}
          format={px}
          onChange={(top) => {
            getArticle(stageRef.current)?.scrollTo({
              top,
              behavior: "instant",
            });
          }}
        />
        <DrawingStatus lines={3}>
          {drawing && <Result {...drawing} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface PlaceProps {
  article: Box;
  toc: Box;
  /** The rows that the bar covers. */
  rows: { top: number; bottom: number };
  /** Where the line is, from the top of the article. */
  line: number;
  base: number;
  current: number;
  count: number;
}

function Result({ current, count, line, base }: PlaceProps) {
  const title = allSections[current]?.title;
  if (!title) return null;
  return (
    <>
      The <Ink tone="guide">line</Ink> is in “{title}”, so its link is current.
      The bar covers{" "}
      <Ink tone="space">
        {count} {count === 1 ? "row" : "rows"}
      </Ink>
      , for the {count === 1 ? "section" : "sections"} on the screen.
      {line > base + 1 &&
        " The end of the article is near, so the line moves down, and the last sections get their turn."}
    </>
  );
}

function Overlay({ article, toc, rows, line }: PlaceProps) {
  const y = article.top + line;
  const from = article.right + 6;
  const to = toc.left - 6;
  return (
    <>
      <Lines>
        <path
          d={`M${from} ${article.top}L${to} ${rows.top}V${rows.bottom}L${from} ${article.bottom}Z`}
          className="fill-secondary/10 stroke-secondary"
        />
        <Guide y={y} from={article.left} to={article.right} />
      </Lines>
      <Tag x={article.right - 14} y={y} tone="guide" anchor="end">
        line
      </Tag>
    </>
  );
}
