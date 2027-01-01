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
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import { useRef, useState } from "react";
import { Choice, Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hidden, Lines, Tag } from "../marks.react.tsx";
import { getBox, px, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const RADIUS = 12;
const TOP = 56;

const pages = [
  "Overview",
  "Getting started",
  "Usage",
  "API reference",
  "Accessibility",
  "Changelog",
];

function getId(index: number) {
  return `strip-drawing-${index}`;
}

type Place = "first" | "middle" | "last";

const places: Record<Place, number> = {
  first: 0,
  middle: 2,
  last: pages.length - 1,
};

function getPlace(selected: number): Place {
  if (selected === places.first) return "first";
  if (selected === places.last) return "last";
  return "middle";
}

function getStrip(stage: HTMLElement | null) {
  return stage?.querySelector<HTMLElement>("[role=tablist]") ?? null;
}

export default function StripSpread() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(places.first);
  const place = getPlace(selected);
  const stageWidth = useWidth(stageRef, 1056);
  // The width of the Scrolling Tab Strip example. On a small screen it's
  // narrower, so there's room beside it for the tabs that it hides.
  const width = Math.min(416, stageWidth * 0.64);

  const drawing = useMeasure(stageRef, (stage) => {
    const strip = getStrip(stage);
    const panels = stage.querySelector(".ui-tab-panels");
    if (!strip || !panels) return null;
    const { borderTopLeftRadius, borderTopRightRadius } =
      getComputedStyle(panels);
    const tabs = strip.querySelectorAll("[role=tab]");
    const page = getComputedStyle(document.documentElement);
    return {
      view: getBox(strip, stage),
      panels: getBox(panels, stage),
      tabs: Array.from(tabs, (tab) => getBox(tab, stage)),
      scroll: strip.scrollLeft,
      max: strip.scrollWidth - strip.clientWidth,
      start: Number.parseFloat(borderTopLeftRadius) || 0,
      end: Number.parseFloat(borderTopRightRadius) || 0,
      // The width of a letter in a tag, which grows with the font of the page.
      letter: (Number.parseFloat(page.fontSize) || 16) * 0.42,
      // The fades and the corners follow the scroll with this feature.
      follows: CSS.supports("animation-timeline: scroll()"),
    };
  });

  const setScroll = (left: number) => {
    getStrip(stageRef.current)?.scrollTo({ left, behavior: "instant" });
  };

  const selectPlace = (place: Place) => {
    setSelected(places[place]);
    const max = drawing?.max ?? 0;
    setScroll({ first: 0, middle: max / 2, last: max }[place]);
  };

  // Beside the tabs on a phone, there's only room for the number.
  const cornerName = stageWidth < 640 ? "" : "corner ";
  const first = drawing?.tabs[0];
  const last = drawing?.tabs.at(-1);
  const overlay = drawing && first && last && (
    <>
      <Lines>
        <Hidden box={{ ...first, width: drawing.view.left - first.left }} />
        <Hidden
          box={{
            ...first,
            left: drawing.view.right,
            width: last.right - drawing.view.right,
          }}
        />
        {drawing.tabs.map((tab, index) => {
          const { view } = drawing;
          if (!index) return null;
          if (tab.left > view.left - 1 && tab.left < view.right + 1) {
            return null;
          }
          return (
            <Guide
              key={index}
              x={tab.left}
              tone="quiet"
              dashed
              from={first.top}
              to={first.bottom}
            />
          );
        })}
        <PanelCorner box={drawing.panels} radius={drawing.start} side="start" />
        <PanelCorner box={drawing.panels} radius={drawing.end} side="end" />
      </Lines>
      {drawing.tabs.map((tab, index) => {
        // A hidden tab has no text to read, so its shape has its name.
        const { view } = drawing;
        const before = tab.left < view.left;
        const from = Math.max(0, before ? tab.left : view.right, tab.left);
        const to = Math.min(
          stageWidth,
          before ? view.left : tab.right,
          tab.right,
        );
        const name = pages[index];
        if (!name) return null;
        if (to - from < name.length * drawing.letter + 12) return null;
        return (
          <Tag
            key={name}
            x={(from + to) / 2}
            y={(first.top + first.bottom) / 2}
            tone="quiet"
          >
            {name}
          </Tag>
        );
      })}
      <Tag
        x={drawing.panels.left - 6}
        y={drawing.panels.top + 14}
        tone="guide"
        anchor="end"
      >
        {cornerName}
        {round(drawing.start)}
      </Tag>
      <Tag
        x={drawing.panels.right + 6}
        y={drawing.panels.top + 14}
        tone="guide"
        anchor="start"
      >
        {cornerName}
        {round(drawing.end)}
      </Tag>
    </>
  );
  return (
    <Drawing full label="A strip of tabs with the ones that it hides">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            className="flex justify-center"
            style={{ paddingTop: TOP, paddingBottom: TOP }}
          >
            <Tabs
              selectedId={getId(selected)}
              setSelectedId={(id) => {
                const index = pages.findIndex(
                  (_, index) => getId(index) === id,
                );
                if (index >= 0) setSelected(index);
              }}
              // The sentences below follow this size, so a theme can't change
              // it.
              $rounded={px(RADIUS)}
              style={{ width }}
            >
              <TabList aria-label="Documentation">
                {pages.map((page, index) => (
                  <Tab key={page} id={getId(index)} separator={!!index}>
                    {page}
                  </Tab>
                ))}
              </TabList>
              <TabPanels>
                <TabPanel single className="h-20">
                  The {pages[selected]} page.
                </TabPanel>
              </TabPanels>
            </Tabs>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-center sm:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Scrolled"
          min={0}
          max={Math.round(drawing?.max ?? 300)}
          value={drawing?.scroll ?? 0}
          format={px}
          onChange={setScroll}
        />
        <Choice
          label="Selected tab"
          value={place}
          options={[
            { value: "first", label: "First" },
            { value: "middle", label: "Middle" },
            { value: "last", label: "Last" },
          ]}
          onChange={selectPlace}
        />
        <DrawingStatus className="sm:col-span-full">
          {drawing && getResult({ place, ...drawing })}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultParams {
  place: Place;
  scroll: number;
  max: number;
  start: number;
  end: number;
  follows: boolean;
}

/** Says why the corners have their shape. */
function getResult({ place, scroll, max, start, end, follows }: ResultParams) {
  if (!follows) {
    return "This browser can’t fade the tabs as they scroll, so the corners keep their shape.";
  }
  if (place === "first") {
    if (scroll < 3) {
      return "The first tab and the panel share a straight side, so the corner is square.";
    }
    if (start < RADIUS) {
      return "The first tab fades out, and the corner turns round at the same pace.";
    }
    return "The fade hides this end of the strip, so the corner is round.";
  }
  if (place === "last") {
    if (max - scroll < 3) {
      return "The strip leaves room after the last tab, so the corner is round.";
    }
    if (end < RADIUS) {
      return "The last tab passes over the corner. The corner turns square for it, and round again as the fade hides the tab.";
    }
    return "The fade hides this end of the strip, so the corner is round again.";
  }
  return "The tabs fade out before they reach a corner, so both corners stay round.";
}

interface PanelCornerProps {
  box: { left: number; right: number; top: number };
  radius: number;
  side: "start" | "end";
}

/** The curve of a top corner of the panel, or its angle when it's square. */
function PanelCorner({ box, radius, side }: PanelCornerProps) {
  const start = side === "start";
  const x = start ? box.left + 0.5 : box.right - 0.5;
  const y = box.top + 0.5;
  // The mark goes on along both sides, so a square corner has one too.
  const length = RADIUS + 6;
  const to = start ? 1 : -1;
  return (
    <path
      d={`M${x} ${y + length}V${y + radius}A${radius} ${radius} 0 0 ${start ? 1 : 0} ${x + radius * to} ${y}H${x + length * to}`}
      fill="none"
      strokeWidth={2}
      className="stroke-brand"
    />
  );
}
