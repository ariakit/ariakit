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
import { Corner, Guide, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import {
  getBox,
  getRadius,
  px,
  round,
  useMeasure,
  useWidth,
} from "../measure.ts";
import { Stage } from "../stage.react.tsx";

type Curve = "cut" | "adapt";

const RADIUS = 12;
// The edge of the tabs takes a part of the space that the curves need.
const EDGE = 1;
const MAX_SPACE = 24;
const TOP = 40;

// The names are short, so both tabs show at this scale.
const pages = {
  plan: { name: "Plan", text: "The redesign is on track for June." },
  team: { name: "Team", text: "Six people work in two teams." },
};

function getId(page: string) {
  return `folder-drawing-${page}`;
}

export default function FolderDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState(16);
  const [curve, setCurve] = useState<Curve>("cut");
  const width = useWidth(stageRef, 702);
  // A phone has room for the whole first tab at the smaller scale.
  const scale = width < 480 ? 2.5 : 4;

  const drawing = useMeasure(stageRef, (stage) => {
    const first = stage.querySelector("[role=tab]");
    const tab = stage.querySelector("[role=tab][aria-selected=true]");
    const panels = stage.querySelector(".ui-tab-panels");
    if (!first || !tab || !panels) return null;
    const read = (value: string) => Number.parseFloat(value) || 0;
    // The panel keeps the edge of the tabs, and the one of a tab gets thicker
    // with the keyboard focus.
    const edge = read(getComputedStyle(panels).borderLeftWidth);
    // Each curve is a box beside a foot of the tab. Below a ring, the box goes
    // on for 3px to cover the edge of the panel.
    const below = edge ? 0 : 3;
    const start = getComputedStyle(tab, "::before");
    const end = getComputedStyle(tab, "::after");
    // A cut takes a part of the width, so only the height has the whole radius.
    const height = read(start.height);
    const radius = Math.max(0, height - below);
    // The focus makes both boxes wider. The one at the end is never cut here,
    // so it has only its radius and that extra part.
    const extra = read(end.width) - (read(end.height) - below);
    const box = getBox(tab, stage);
    return {
      first: tab === first,
      panels: getBox(panels, stage),
      start: getBox(first, stage).left,
      corner: getRadius(panels),
      curve: {
        radius,
        shown: Math.max(0, read(start.width) - extra),
        x: box.left + (edge - radius) * scale,
        y: box.bottom - height * scale,
      },
    };
  });

  const overlay = drawing && (
    <>
      <Lines>
        <Guide x={drawing.panels.left} tone="quiet" to={drawing.panels.top} />
        <Guide x={drawing.start} tone="quiet" to={TOP} />
        <Span
          from={drawing.panels.left}
          to={drawing.start}
          at={TOP / 2}
          tone="quiet"
        />
        <Corner
          box={drawing.panels}
          radius={drawing.corner * scale}
          side="left"
          circle
        />
        <Foot
          x={drawing.curve.x}
          y={drawing.curve.y}
          radius={drawing.curve.radius * scale}
          shown={drawing.curve.shown * scale}
        />
      </Lines>
      <Tag x={drawing.start + 6} y={TOP / 2} tone="quiet" anchor="start">
        space {space}
      </Tag>
      {drawing.curve.radius > 0 && (
        // The name is around the center, or as near to it as the stage allows.
        <Tag
          x={Math.min(drawing.curve.x + 32, width - 4)}
          y={drawing.curve.y - 14}
          anchor="end"
        >
          curve {round(drawing.curve.radius)}
        </Tag>
      )}
      <Tag
        x={drawing.panels.left + drawing.corner * scale + 8}
        y={drawing.panels.top + Math.max(16, drawing.corner * scale)}
        tone="guide"
        anchor="start"
      >
        corner {round(drawing.corner)}
      </Tag>
    </>
  );
  return (
    <Drawing label="The corner where a folder tab meets its panel, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: TOP,
              // The curve starts this far outside of the tabs when it's cut.
              paddingLeft: (RADIUS * 2 + 2) * scale,
              // The tabs grow with the font size of the page.
              height: `calc(${TOP}px + ${5.5 * scale}rem)`,
            }}
          >
            <div
              className="w-96 origin-top-left"
              style={{ transform: `scale(${scale})` }}
            >
              <Tabs
                defaultSelectedId={getId("plan")}
                // The sentences below name these sizes, so a theme can't change
                // them.
                $rounded={px(RADIUS)}
                $border={EDGE}
                $indent={px(space)}
                $folderCurve={curve}
              >
                <TabList aria-label="Project">
                  {Object.entries(pages).map(([page, { name }], index) => (
                    <Tab key={page} id={getId(page)} separator={!!index}>
                      {name}
                    </Tab>
                  ))}
                </TabList>
                <TabPanels>
                  {Object.entries(pages).map(([page, { text }]) => (
                    <TabPanel key={page} tabId={getId(page)}>
                      {text}
                    </TabPanel>
                  ))}
                </TabPanels>
              </Tabs>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Space before the first tab"
          min={0}
          max={MAX_SPACE}
          stops={[RADIUS - EDGE, 2 * RADIUS - EDGE]}
          value={space}
          format={px}
          onChange={setSpace}
        />
        <Choice
          label="Too little space"
          value={curve}
          options={[
            { value: "cut", label: "Cut the curve" },
            { value: "adapt", label: "Shrink both" },
          ]}
          onChange={setCurve}
        />
        <DrawingStatus className="sm:col-span-full">
          {drawing && (
            <Result
              first={drawing.first}
              curve={curve}
              radius={drawing.curve.radius}
              shown={drawing.curve.shown}
              corner={drawing.corner}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultProps {
  first: boolean;
  curve: Curve;
  radius: number;
  shown: number;
  corner: number;
}

/** What the space gives to the curve and to the corner. */
function Result({ first, curve, radius, shown, corner }: ResultProps) {
  if (!first) {
    return "This tab is far from the corner, so the curve and the corner are both whole.";
  }
  if (!shown) {
    return "The tab starts at the edge of the panel, so they share one straight side.";
  }
  if (radius >= RADIUS && corner >= RADIUS) {
    return (
      <>
        The curve and the corner are both whole.{" "}
        <code className="font-mono text-xs">$indent=“auto”</code> gives them
        just enough space.
      </>
    );
  }
  const curveSize = <Ink tone="space">{round(shown)}px</Ink>;
  const cornerSize = <Ink tone="guide">{round(corner)}px</Ink>;
  if (curve === "adapt") {
    return (
      <>
        Both shrink to share the space: {curveSize} for the curve, {cornerSize}{" "}
        for the corner.
      </>
    );
  }
  if (shown < radius) {
    return (
      <>
        The edge cuts the curve after {curveSize}. The corner stays square until
        the whole curve fits.
      </>
    );
  }
  if (!corner) {
    return "The whole curve fits. No space is left for the corner, so it stays square.";
  }
  return <>The whole curve fits. The corner gets the rest, {cornerSize}.</>;
}

interface FootProps {
  x: number;
  y: number;
  radius: number;
  /** The width of the curve that isn't cut. */
  shown: number;
}

/** The curve at the start of a folder tab, with the circle that it follows. */
function Foot({ x, y, radius, shown }: FootProps) {
  if (radius < 1) return null;
  const cut = radius - shown;
  const end = Math.sqrt(radius ** 2 - cut ** 2);
  return (
    <g fill="none" className="stroke-secondary">
      <circle cx={x} cy={y} r={radius} strokeDasharray="3 3" />
      <path
        d={`M${x + radius} ${y}A${radius} ${radius} 0 0 1 ${x + cut} ${y + end}`}
        strokeWidth={2}
      />
      <path d={`M${x} ${y}h${radius}`} />
      <circle cx={x} cy={y} r={3} stroke="none" className="fill-secondary" />
    </g>
  );
}
