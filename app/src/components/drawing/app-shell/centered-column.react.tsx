/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useRef, useState } from "react";
import { Range, Switch } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Hatch, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, px, useMeasure, useWidth } from "../measure.ts";
import { Scaled, ShellSpecimen, getPart } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";

const MAX_WINDOW = 1440;
const MIN_WINDOW = 800;
const WINDOW_HEIGHT = 600;
// The space around the window on the sheet: above it for the names of the
// guides, and below it for the dimensions.
const MARGIN = { x: 24, top: 44, bottom: 52 };

const COLUMN = 672;
const SIDEBAR = 256;
// The least space that the shell keeps at each side of the column before it
// moves it: the gutter, a popout, and a feature.
const SIDE = 11 + 16 + 56;

interface Zone {
  name: string;
  text: string;
  from: number;
  to: number;
}

// The widths at which the shell changes what gives way, from the tracks of its
// content grid. See ui-shell-content-grid in shell.css.
function getZones(start: number, end: number): Zone[] {
  const fits = COLUMN + SIDE * 2 + start + end;
  const centered = fits + Math.abs(start - end);
  const zones: Zone[] = [
    {
      name: "Centered in what’s left",
      text: "No free space is left to even out the sides, so the column sits in the middle of main.",
      from: MIN_WINDOW,
      to: fits,
    },
    {
      name: "Giving way",
      text: "Only the wider side shrinks now. The column starts to leave the center of the window.",
      from: fits,
      to: centered,
    },
    {
      name: "Centered on the window",
      text: "The space on both sides of the column adds up to the same, sidebars included.",
      from: centered,
      to: MAX_WINDOW,
    },
  ];
  return zones.filter((zone) => zone.to > zone.from);
}

export default function CenteredColumnFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(1180);
  const [navigation, setNavigation] = useState(true);
  const [contents, setContents] = useState(false);
  const stageWidth = useWidth(stageRef, 814);
  const room = Math.max(0, stageWidth - MARGIN.x * 2);
  const scale = room / MAX_WINDOW;
  const center = stageWidth / 2;

  const drawing = useMeasure(stageRef, (stage) => {
    const main = getPart(stage, "main");
    const column = getPart(stage, "column");
    if (!windowRef.current || !main || !column) return null;
    return {
      window: getBox(windowRef.current, stage),
      main: getBox(main, stage),
      column: getBox(column, stage),
    };
  });

  const zones = getZones(navigation ? SIDEBAR : 0, contents ? SIDEBAR : 0);
  const zone = zones.findLast(({ from }) => size >= from);

  return (
    <Drawing label="A window with a centered column">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={
            drawing && <Overlay {...drawing} center={center} scale={scale} />
          }
        >
          <div
            className="flex justify-center"
            style={{
              paddingTop: MARGIN.top,
              paddingInline: MARGIN.x,
              paddingBottom: MARGIN.bottom,
            }}
          >
            <Scaled
              ref={windowRef}
              width={size}
              height={WINDOW_HEIGHT}
              fullWidth={MAX_WINDOW}
              className="rounded-md ring-1 ring-(--ak-edge)"
            >
              <ShellSpecimen
                navigation={navigation}
                onNavigationChange={setNavigation}
                contents={contents}
              />
            </Scaled>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="md:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Window width"
          min={MIN_WINDOW}
          max={MAX_WINDOW}
          step={2}
          stops={zones.slice(1).map((zone) => zone.from)}
          value={size}
          format={px}
          onChange={setSize}
        />
        <div className="flex gap-5 md:grid md:content-start md:gap-2">
          <Switch
            label="Navigation"
            checked={navigation}
            onChange={setNavigation}
          />
          <Switch label="Contents" checked={contents} onChange={setContents} />
        </div>
        <p role="status" className="max-w-2xl text-sm md:col-span-full">
          <span className="font-medium">{zone?.name}.</span>{" "}
          <span className="ak-ink-80">{zone?.text}</span>
        </p>
      </DrawingControls>
    </Drawing>
  );
}

interface OverlayProps {
  window: ReturnType<typeof getBox>;
  main: ReturnType<typeof getBox>;
  column: ReturnType<typeof getBox>;
  center: number;
  scale: number;
}

function Overlay({ window, main, column, center, scale }: OverlayProps) {
  const middle = (column.left + column.right) / 2;
  const mainMiddle = (main.left + main.right) / 2;
  const offset = Math.round((middle - center) / scale);
  // The names of the two centers are on the sides that face away from each
  // other. Main is before the center of the window with only an end sidebar.
  const nameSide = mainMiddle < center ? 1 : -1;
  const top = main.top;
  const height = window.bottom - top;
  const sides = [
    { left: main.left, width: column.left - main.left },
    { left: column.right, width: main.right - column.right },
  ];
  const line = window.bottom + 18;
  return (
    <>
      <Lines>
        {sides.map((side, index) => (
          <Hatch key={index} box={{ ...side, top, height }} />
        ))}
        <Guide x={mainMiddle} tone="quiet" dashed />
        <Guide x={center} />
        {offset !== 0 && (
          <>
            <Guide x={middle} tone="space" from={top} to={line + 6} />
            <Span from={center} to={middle} at={line} />
          </>
        )}
      </Lines>
      {sides.map(
        (side, index) =>
          side.width > 34 && (
            <Tag
              key={index}
              x={side.left + side.width / 2}
              y={top + height * 0.72}
            >
              {Math.round(side.width / scale)}
            </Tag>
          ),
      )}
      <Tag
        x={center + nameSide * 6}
        y={MARGIN.top / 2 + 2}
        tone="guide"
        anchor={nameSide < 0 ? "end" : "start"}
      >
        center of the window
      </Tag>
      {Math.abs(mainMiddle - center) > 1 && (
        <Tag
          x={mainMiddle - nameSide * 6}
          y={MARGIN.top / 2 + 2}
          tone="quiet"
          anchor={nameSide < 0 ? "start" : "end"}
        >
          center of main
        </Tag>
      )}
      {offset === 0 ? (
        <Tag x={center} y={line + 6} tone="guide">
          0 off center
        </Tag>
      ) : (
        <Tag x={middle + 8} y={line} anchor="start">
          {offset} off center
        </Tag>
      )}
    </>
  );
}
