/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  TabList,
  TabProvider,
} from "@ariakit/ui/components/tabs.ariakit.react";
import { useRef, useState } from "react";
import { Range } from "#app/components/drawing/controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
} from "#app/components/drawing/drawing.react.tsx";
import {
  Corner,
  Ink,
  Lines,
  Tag,
} from "#app/components/drawing/marks.react.tsx";
import {
  getBox,
  getRadius,
  px,
  round,
  useMeasure,
  useWidth,
} from "#app/components/drawing/measure.ts";
import { Stage } from "#app/components/drawing/stage.react.tsx";

const tabs = {
  overview: "Overview",
  activity: "Activity",
  members: "Members",
};

/** The radius that `$rounded="xl"` gives the tabs. */
const TAB_RADIUS = 12;
const HEIGHT = 208;
const MAX_SCALE = 2.25;
const MAX_PADDING = 12;
// The width of the tab list with the most padding, and room beside it.
const ROOM = 340;

/** Finds the box that shows behind the selected tab. */
function getSelectedBox(stage: HTMLElement) {
  // The glider draws the box in an element of its own. With reduced motion or
  // forced colors, it stays off, and the tab paints the box.
  const box = stage.querySelector(
    ".ui-glider-track:not([data-hidden]) .ui-glider-box[data-selected]",
  );
  return box ?? stage.querySelector('[aria-selected="true"]');
}

export default function GliderRadius() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [padding, setPadding] = useState(4);
  const width = useWidth(stageRef, 814);
  const scale = Math.min(MAX_SCALE, width / ROOM);
  const drawing = useMeasure(stageRef, (stage) => {
    const list = stage.querySelector('[role="tablist"]');
    const box = getSelectedBox(stage);
    if (!list || !box) return null;
    return {
      list: { box: getBox(list, stage), radius: getRadius(list) },
      selected: { box: getBox(box, stage), radius: getRadius(box) },
    };
  });
  const overlay = drawing && (
    <>
      <Lines>
        <Corner
          box={drawing.list.box}
          radius={drawing.list.radius * scale}
          side="top"
        />
        <Corner
          box={drawing.selected.box}
          radius={drawing.selected.radius * scale}
          side="left"
          tone="space"
        />
      </Lines>
      <Tag
        x={drawing.list.box.left + drawing.list.radius * scale}
        y={drawing.list.box.top - 18}
        tone="guide"
      >
        {round(drawing.list.radius)}px
      </Tag>
      <Tag
        x={drawing.selected.box.left + drawing.selected.radius * scale}
        y={drawing.list.box.bottom + 18}
      >
        {round(drawing.selected.radius)}px
      </Tag>
    </>
  );
  return (
    <Drawing label="The corners of a tab list and its selected tab, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            // The page names the radius of a tab, so it stays when the Theme
            // panel changes the ones of the site.
            className="[--radius:4px] grid place-items-center overflow-clip"
            style={{ height: HEIGHT }}
          >
            <div className="w-max" style={{ transform: `scale(${scale})` }}>
              <TabProvider defaultSelectedId="overview">
                <TabList
                  aria-label="Section"
                  $kind="segmented"
                  $rounded="xl"
                  $p={`${padding}px`}
                  tabs={tabs}
                >
                  <Glider />
                </TabList>
              </TabProvider>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Padding of the tab list"
          min={0}
          max={MAX_PADDING}
          value={padding}
          format={px}
          onChange={setPadding}
        />
        {/* As wide as its longest text, so the slider keeps its width. */}
        <p className="min-w-[23ch] font-mono text-xs leading-5">
          <Ink tone="space">
            tab {round(drawing?.selected.radius ?? TAB_RADIUS)}
          </Ink>{" "}
          + {padding} ={" "}
          <Ink tone="guide">
            list {round(drawing?.list.radius ?? TAB_RADIUS + padding)}px
          </Ink>
        </p>
      </DrawingControls>
    </Drawing>
  );
}
