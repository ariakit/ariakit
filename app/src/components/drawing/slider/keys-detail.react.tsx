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
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { formatList } from "../format.ts";
import { HeardBar, HeardLine } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { Arrow, Guide, Ink, Lines, Tag } from "../marks.react.tsx";
import { getBox, getRem, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const MIN = 10;
const MAX = 30;
/** What Page Up and Page Down do, which is a tenth of the range. */
const LARGE_STEP = 2;

/**
 * The distance between two arrows in rem, so the labels have room in any font.
 */
const LANE = 1.375;
/** The space between an arrow and the parts beside it. */
const SPACE = 4;

interface Move {
  /** The keys that go to the same value. */
  keys: string[];
  value: number;
}

/** Joins the keys that go to the same value, and drops the ones that don't. */
function getMoves(value: number, targets: [key: string, target: number][]) {
  const moves: Move[] = [];
  for (const [key, target] of targets) {
    const next = Math.min(MAX, Math.max(MIN, target));
    if (next === value) continue;
    const last = moves.at(-1);
    if (last?.value === next) {
      last.keys.push(key);
      continue;
    }
    moves.push({ keys: [key], value: next });
  }
  return moves;
}

function getUpMoves(value: number) {
  return getMoves(value, [
    ["Right", value + 1],
    ["Up", value + 1],
    ["Page Up", value + LARGE_STEP],
    ["End", MAX],
  ]);
}

function getDownMoves(value: number) {
  return getMoves(value, [
    ["Left", value - 1],
    ["Down", value - 1],
    ["Page Down", value - LARGE_STEP],
    ["Home", MIN],
  ]);
}

export default function SliderKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(20);
  const [hasFormat, setHasFormat] = useState(true);

  const result = useMeasure(stageRef, (stage) => {
    const input = stage.querySelector("input");
    const thumb = stage.querySelector<HTMLElement>(".ui-slider-thumb");
    const marks = Array.from(stage.querySelectorAll(".ui-slider-mark"));
    if (!input || !thumb) return null;
    const heard = readHeard(input);
    const getCenter = (element: Element) => {
      const { left, right } = getBox(element, stage);
      return (left + right) / 2;
    };
    const thumbBox = getBox(thumb, stage);
    // The thumb gets smaller while people press it, but its layout doesn't.
    const top = (thumbBox.top + thumbBox.bottom - thumb.offsetHeight) / 2;
    const bottoms = marks.map((mark) => getBox(mark, stage).bottom);
    // Forced colors hide the drawn parts, and show the native control.
    const places = thumb.getClientRects().length && {
      // From the same moment as the places, so no arrow starts at an old one.
      value: input.valueAsNumber,
      thumb: getCenter(thumb),
      // Each value has a mark, which is right under the thumb at this value.
      values: marks.map(getCenter),
      top,
      bottom: Math.max(...bottoms),
      rem: getRem(stage),
    };
    return { heard, places: places || null };
  });

  const places = result?.places;
  return (
    <Drawing label="Where each key puts the thumb of a slider, and what a screen reader reads">
      <DrawingBox>
        <Stage ref={stageRef} overlay={places && <Overlay {...places} />}>
          <div className="grid justify-center grid-cols-[minmax(0,32rem)] px-4 pt-6 pb-24">
            <SliderField
              min={MIN}
              max={MAX}
              value={value}
              setValue={setValue}
              format={hasFormat ? (value) => `${value} °C` : undefined}
            >
              <SliderLabel>Temperature</SliderLabel>
              <SliderValue />
              {/* Room for the arrows of the keys that raise the value. */}
              <Slider className="mt-20" />
            </SliderField>
          </div>
        </Stage>
        <HeardBar>
          <HeardLine
            heard={result?.heard}
            longest={{
              name: "Temperature",
              role: "slider",
              states: ["20 °C"],
            }}
          />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <Switch label="format" checked={hasFormat} onChange={setHasFormat} />
        {/* The middle value has the longest text. */}
        <DrawingStatus
          className="tabular-nums"
          texts={[<Result key="longest" value={20} />]}
        >
          <Result value={value} />
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

function formatMoves(moves: Move[]) {
  const ways = moves.map(({ keys, value }, index) => {
    const verb = keys.length > 1 ? "go to" : "goes to";
    return `${formatList(keys)} ${index ? "to" : verb} ${value}`;
  });
  return formatList(ways);
}

function Result({ value }: { value: number }) {
  const sentences = [getUpMoves(value), getDownMoves(value)]
    .filter((moves) => moves.length)
    .map(formatMoves);
  return (
    <>
      From <Ink tone="guide">{value}</Ink>, {sentences.join(". ")}.
    </>
  );
}

interface OverlayProps {
  value: number;
  /** The center of the thumb. */
  thumb: number;
  /** The place of each value, from the lowest one. */
  values: number[];
  /** The top of the thumb. */
  top: number;
  /** The bottom of the marks under the track. */
  bottom: number;
  rem: number;
}

function Overlay({ value, thumb, values, top, bottom, rem }: OverlayProps) {
  const laneSize = LANE * rem;
  const last = values.at(-1) ?? thumb;
  const first = values[0] ?? thumb;
  const getWays = (moves: Move[], side: 1 | -1) =>
    moves.map(({ keys, value }, index) => {
      // The longest arrow is the closest one to the track. So the line from a
      // nearer value to the track passes no label.
      const lane = moves.length - index;
      const start = side === 1 ? top : bottom;
      const end = values[value - MIN] ?? thumb;
      return {
        name: keys.join(", "),
        y: start - side * (lane * laneSize - laneSize / 3),
        end,
        isLimit: end === last || end === first,
      };
    });
  const up = getWays(getUpMoves(value), 1);
  const down = getWays(getDownMoves(value), -1);
  const ways = [...up, ...down];
  // The labels of the keys that raise the value are before the thumb, and the
  // other ones after it. Near an end, they are past the arrows instead.
  const room = 6 * rem;
  const hasRoomBefore = thumb - first > room;
  const hasRoomAfter = last - thumb > room;
  const renderLabel = ({ name, y, end, isLimit }: (typeof ways)[number]) => {
    const isUp = end > thumb;
    const hasRoom = isUp ? hasRoomBefore : hasRoomAfter;
    if (!hasRoom && isLimit) {
      return (
        <Tag key={name} x={(thumb + end) / 2} y={y}>
          {name}
        </Tag>
      );
    }
    const x = hasRoom ? thumb : end;
    const isBefore = isUp === hasRoom;
    return (
      <Tag
        key={name}
        x={x + (isBefore ? -SPACE : SPACE)}
        y={y}
        anchor={isBefore ? "end" : "start"}
      >
        {name}
      </Tag>
    );
  };
  return (
    <>
      <Lines>
        {up[0] && <Guide x={thumb} from={up[0].y} to={top} />}
        {down[0] && <Guide x={thumb} from={bottom} to={down[0].y} />}
        {ways.map(({ name, y, end }) => {
          const isUp = end > thumb;
          return (
            <g key={name}>
              <Guide
                x={end}
                tone="quiet"
                dashed
                from={isUp ? y : bottom}
                to={isUp ? top : y}
              />
              <Arrow
                points={[
                  { x: thumb, y },
                  { x: end, y },
                ]}
              />
            </g>
          );
        })}
      </Lines>
      {ways.map(renderLabel)}
    </>
  );
}
