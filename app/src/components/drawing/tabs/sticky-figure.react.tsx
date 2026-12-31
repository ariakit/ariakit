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
  CheckboxField,
  CheckboxLabel,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  TabRow,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import type { CSSProperties } from "react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Hatch, Hidden, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, px, useMeasure } from "../measure.ts";
import { Parts } from "../parts.react.tsx";
import { Stage } from "../stage.react.tsx";

type Part = "row" | "frame" | "cover" | "padding";

const RADIUS = 12;
const WINDOW_HEIGHT = 264;
// The room above and below the window, for the parts of the panel that it
// hides.
const ROOM = 72;

const parts: { id: Part; name: string; text: string }[] = [
  {
    id: "row",
    name: "Row",
    text: "Sticks to the top of the window. The page scrolls the panel, so there’s one scrollbar, not two.",
  },
  {
    id: "frame",
    name: "Frame",
    text: "The row draws the edge and the corners of the panel, down to the end of the window. They stay in view while the panel scrolls under them.",
  },
  {
    id: "cover",
    name: "Cover",
    text: "The color of the strip hides what scrolls past the frame. It also takes the presses there, so nothing hidden gets one.",
  },
  {
    id: "padding",
    name: "Scroll padding",
    text: "Yours to set on the page, a little taller than the row and the space above it. Without it, a field with the focus can end up behind the row.",
  },
];

// Two tabs fit in the window on a phone.
const recipes = {
  bread: {
    name: "Bread",
    steps: [
      "Mix the flour, the water, and the yeast",
      "Rest the dough for 30 minutes",
      "Add the salt",
      "Fold the dough four times",
      "Let it rise until it doubles",
      "Shape it into a loaf",
      "Heat the oven to 240 °C",
      "Score the top with a sharp knife",
      "Bake for 20 minutes with steam",
      "Bake for 25 minutes without steam",
      "Cool it on a rack",
    ],
  },
  soup: {
    name: "Soup",
    steps: ["Chop the onions", "Simmer the stock", "Season to taste"],
  },
};

function getId(recipe: string) {
  return `sticky-drawing-${recipe}`;
}

export default function StickyFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<Part>("frame");
  const [space, setSpace] = useState(2);

  const drawing = useMeasure(stageRef, (stage) => {
    const row = stage.querySelector(".ui-tab-row");
    const panels = stage.querySelector(".ui-tab-panels");
    const view = windowRef.current;
    if (!row || !panels || !view) return null;
    const rowBox = getBox(row, stage);
    // The row draws the frame of the panel with a box after its content.
    const frame = getComputedStyle(row, "::after");
    const read = (value: string) => Number.parseFloat(value) || 0;
    const left = rowBox.left + read(frame.left);
    const top = rowBox.top + read(frame.top);
    return {
      view: getBox(view, stage),
      row: rowBox,
      panels: getBox(panels, stage),
      frame: {
        left,
        top,
        right: left + read(frame.width),
        bottom: top + read(frame.height),
        // The top left corner is square below a selected first tab, and all of
        // them are smaller without a space around the tabs.
        radii: [
          read(frame.borderTopLeftRadius),
          read(frame.borderTopRightRadius),
          read(frame.borderBottomRightRadius),
          read(frame.borderBottomLeftRadius),
        ] satisfies FrameLineProps["radii"],
      },
      padding: read(getComputedStyle(view).scrollPaddingTop),
      scroll: view.scrollTop,
      max: view.scrollHeight - view.clientHeight,
    };
  });

  const style: CSSProperties & Record<`--${string}`, string> = {
    height: WINDOW_HEIGHT,
    containerType: "size",
    // The row takes these from the shell around it, which is the one of the
    // site here, not of this window.
    "--scrollport-start": "0px",
    "--scrollport-end": "0px",
    // The row is about 2.5rem tall.
    scrollPaddingTop: `calc(${space} * var(--spacing) + 3.25rem)`,
    scrollPaddingBottom: `calc(${space} * var(--spacing))`,
  };

  const { view, frame, panels } = drawing ?? {};
  // Each part has its height beside the window.
  const heights: Record<Part, { from: number; to: number }[]> = {
    row: drawing ? [{ from: drawing.row.top, to: drawing.frame.top }] : [],
    frame: frame ? [{ from: frame.top, to: frame.bottom }] : [],
    cover:
      view && frame
        ? [
            { from: view.top, to: frame.top },
            { from: frame.bottom, to: view.bottom },
          ]
        : [],
    padding:
      view && drawing
        ? [{ from: view.top, to: view.top + drawing.padding }]
        : [],
  };
  const spans = heights[part].filter(({ from, to }) => to - from >= 1);
  const overlay = view && frame && panels && (
    <>
      <Lines>
        <Hidden box={{ ...panels, height: view.top - panels.top }} />
        <Hidden
          box={{
            ...panels,
            top: view.bottom,
            height: panels.bottom - view.bottom,
          }}
        />
        {part === "frame" ? (
          <FrameLine {...frame} />
        ) : (
          spans.map(({ from, to }) => (
            <Hatch key={from} box={{ ...view, top: from, height: to - from }} />
          ))
        )}
        {spans.map(({ from, to }) => (
          <Span key={from} vertical from={from} to={to} at={view.right + 10} />
        ))}
      </Lines>
      {view.top - panels.top > 32 && (
        <Tag
          x={(view.left + view.right) / 2}
          y={(Math.max(0, panels.top) + view.top) / 2}
          tone="quiet"
        >
          hidden
        </Tag>
      )}
      {panels.bottom - view.bottom > 32 && (
        <Tag
          x={(view.left + view.right) / 2}
          y={view.bottom + Math.min(ROOM, panels.bottom - view.bottom) / 2}
          tone="quiet"
        >
          hidden
        </Tag>
      )}
      {spans.map(({ from, to }) => (
        <Tag key={from} x={view.right + 16} y={(from + to) / 2} anchor="start">
          {Math.round(to - from)}
        </Tag>
      ))}
    </>
  );
  return (
    <Drawing label="A window with a tab row that stays at the top">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            className="flex justify-center"
            style={{ paddingTop: ROOM, paddingBottom: ROOM }}
          >
            <Frame
              ref={windowRef}
              role="group"
              aria-label="Scrollable window"
              tabIndex={0}
              $layer="canvas"
              $darken={0.5}
              $border
              className="w-md max-w-[calc(100%-6rem)] overflow-y-auto overscroll-contain outline-none scrollbar-thin"
              style={style}
            >
              <Tabs
                defaultSelectedId={getId("bread")}
                $rounded={px(RADIUS)}
                $outerEdge={false}
                $darken={false}
                $m={space}
              >
                <TabRow $sticky>
                  <TabList aria-label="Recipes">
                    {Object.entries(recipes).map(
                      ([recipe, { name }], index) => (
                        <Tab
                          key={recipe}
                          id={getId(recipe)}
                          separator={!!index}
                        >
                          {name}
                        </Tab>
                      ),
                    )}
                  </TabList>
                </TabRow>
                <TabPanels>
                  {Object.entries(recipes).map(([recipe, { steps }]) => (
                    <TabPanel
                      key={recipe}
                      tabId={getId(recipe)}
                      className="grid content-start gap-3"
                    >
                      {steps.map((step) => (
                        <CheckboxField key={step}>
                          <CheckboxLabel>{step}</CheckboxLabel>
                        </CheckboxField>
                      ))}
                    </TabPanel>
                  ))}
                </TabPanels>
              </Tabs>
            </Frame>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="sm:grid-cols-2">
        <Range
          label="Scrolled"
          min={0}
          max={Math.round(drawing?.max ?? 200)}
          value={drawing?.scroll ?? 0}
          format={px}
          onChange={(top) =>
            windowRef.current?.scrollTo({ top, behavior: "instant" })
          }
        />
        <Range
          label="Space around the tabs"
          min={0}
          max={4}
          value={space}
          format={(value) => `$m={${value}}`}
          onChange={setSpace}
        />
      </DrawingControls>
      <Parts label="Parts" parts={parts} value={part} onChange={setPart} />
    </Drawing>
  );
}

interface FrameLineProps {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** The radius of each corner, from the top left one clockwise. */
  radii: [number, number, number, number];
}

/** The outline of the frame, with the radius that each corner has. */
function FrameLine({ left, top, right, bottom, radii }: FrameLineProps) {
  const [x1, y1, x2, y2] = [left + 0.5, top + 0.5, right - 0.5, bottom - 0.5];
  const [a, b, c, d] = radii;
  const arc = (radius: number, x: number, y: number) =>
    `a${radius} ${radius} 0 0 1 ${x * radius} ${y * radius}`;
  return (
    <path
      d={`M${x1} ${y1 + a}${arc(a, 1, -1)}H${x2 - b}${arc(b, 1, 1)}V${y2 - c}${arc(c, -1, 1)}H${x1 + d}${arc(d, -1, -1)}Z`}
      fill="none"
      strokeWidth={2}
      className="stroke-secondary"
    />
  );
}
