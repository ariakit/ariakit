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
  Avatar,
  AvatarSlot,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { cx } from "clava";
import { useRef, useState } from "react";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, useMeasure, useWidth } from "../measure.ts";
import { Parts } from "../parts.react.tsx";
import { Stage } from "../stage.react.tsx";

type Part = "initials" | "slot" | "cut" | "ring";

const SIZES = [24, 32, 40, 56, 80];
const DRAWN = 232;
const HEIGHT = 380;
// The least room at each side of the avatar, for a line and its value.
const ROOM = 64;

export default function AvatarPartsFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(40);
  const [part, setPart] = useState<Part>("slot");
  const width = useWidth(stageRef, 814);
  const drawn = Math.min(DRAWN, width - ROOM * 2);
  const scale = drawn / size;
  const center = { x: width / 2, y: HEIGHT / 2 };

  const drawing = useMeasure(stageRef, (stage) => {
    const avatar = stage.querySelector<HTMLElement>(".ui-avatar");
    const slot = stage.querySelector<HTMLElement>(".ui-avatar-slot");
    if (!avatar || !slot) return null;
    const style = getComputedStyle(slot);
    const ring = getComputedStyle(avatar, "::before");
    return {
      avatar: getBox(avatar, stage),
      slot: getBox(slot, stage),
      cut: Number.parseFloat(style.borderTopWidth) || 0,
      ring: Number.parseFloat(ring.borderTopWidth) || 0,
      room: -(Number.parseFloat(ring.top) || 0),
    };
  });

  const radius = drawn / 2;
  // Where the line for the height of the initials is, beside the avatar.
  const capLine = Math.min(radius + 32, width / 2 - ROOM + 10);
  const slotRadius = (drawing?.slot.width ?? 0) / 2;
  const slotCenter = drawing && {
    x: (drawing.slot.left + drawing.slot.right) / 2,
    y: (drawing.slot.top + drawing.slot.bottom) / 2,
  };
  const cap = drawn * 0.3;
  const round = (value: number) => `${Math.round(value * 10) / 10}px`;
  const ring = drawing ? drawing.ring : 0;
  const gap = drawing ? drawing.room - drawing.ring : 0;

  const overlay = drawing && slotCenter && (
    <>
      <Lines>
        <Guide x={center.x} tone="quiet" dashed />
        <Guide y={center.y} tone="quiet" dashed />
        <circle
          cx={center.x}
          cy={center.y}
          r={radius}
          fill="none"
          className="stroke-brand"
        />
        {part === "initials" && (
          <>
            <Guide y={center.y - cap / 2} tone="space" />
            <Guide y={center.y + cap / 2} tone="space" />
            <Span
              vertical
              from={center.y - cap / 2}
              to={center.y + cap / 2}
              at={center.x + capLine}
            />
          </>
        )}
        {part === "slot" && (
          <>
            <line
              x1={center.x}
              y1={center.y}
              x2={slotCenter.x}
              y2={slotCenter.y}
              className="stroke-secondary"
            />
            <circle
              cx={slotCenter.x}
              cy={slotCenter.y}
              r={slotRadius}
              fill="none"
              className="stroke-secondary"
            />
            <circle
              cx={slotCenter.x}
              cy={slotCenter.y}
              r={3}
              className="fill-secondary"
            />
            <path
              d={`M${center.x + 34} ${center.y}A34 34 0 0 1 ${center.x + 34 * Math.SQRT1_2} ${center.y + 34 * Math.SQRT1_2}`}
              fill="none"
              className="stroke-secondary"
            />
          </>
        )}
        {part === "cut" && (
          <>
            <circle
              cx={slotCenter.x}
              cy={slotCenter.y}
              r={slotRadius}
              fill="none"
              className="stroke-secondary"
            />
            <circle
              cx={slotCenter.x}
              cy={slotCenter.y}
              r={slotRadius - drawing.cut * scale}
              fill="none"
              className="stroke-secondary"
            />
          </>
        )}
        {part === "ring" && (
          <>
            <circle
              cx={center.x}
              cy={center.y}
              r={radius + gap * scale}
              fill="none"
              className="stroke-secondary"
            />
            <circle
              cx={center.x}
              cy={center.y}
              r={radius + (gap + ring) * scale}
              fill="none"
              className="stroke-secondary"
            />
          </>
        )}
        {part === "slot" && <Outline box={drawing.slot} tone="space" dashed />}
      </Lines>
      <Tag x={center.x} y={center.y - radius - 26} tone="guide">
        {size}px
      </Tag>
      {part === "initials" && (
        <Tag x={center.x + capLine + 8} y={center.y} anchor="start">
          {round(size * 0.3)}
        </Tag>
      )}
      {part === "slot" && (
        <>
          <Tag x={center.x + 42} y={center.y + 15} anchor="start">
            45°
          </Tag>
          <Tag x={drawing.slot.right + 8} y={slotCenter.y} anchor="start">
            {round(drawing.slot.width / scale)}
          </Tag>
        </>
      )}
      {part === "cut" && (
        <Tag x={drawing.slot.right + 8} y={slotCenter.y} anchor="start">
          {round(drawing.cut)}
        </Tag>
      )}
      {part === "ring" && (
        <Tag x={center.x} y={center.y + radius + drawing.room * scale + 16}>
          {round(gap)} + {round(ring)}
        </Tag>
      )}
    </>
  );
  return (
    <Drawing label="The parts of an avatar, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div className="grid place-items-center" style={{ height: HEIGHT }}>
            {/* The avatar keeps its real size, and a transform enlarges it. So
              its lines round to pixels as they do on the page. */}
            <div
              style={{
                width: size,
                height: size,
                transform: `scale(${scale})`,
              }}
            >
              <Avatar
                key={size}
                $size={`${size}px`}
                $layer="brand"
                $hue="blue"
                $ring={part === "ring"}
              >
                RD
                <AvatarSlot $layer="success" />
              </Avatar>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <div
          role="group"
          aria-label="Size of the avatar"
          className="flex flex-wrap items-end justify-center gap-x-6 gap-y-3"
        >
          {SIZES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === size}
              onClick={() => setSize(value)}
              className={cx(
                "grid cursor-pointer justify-items-center gap-2 rounded-md p-2 outline-brand focus-visible:outline-2",
                value !== size && "opacity-60 hover:opacity-100",
              )}
            >
              <Avatar $size={`${value}px`} $layer="brand" $hue="blue">
                RD
                <AvatarSlot $layer="success" />
              </Avatar>
              <span
                className={cx(
                  "border-b font-mono text-xs tabular-nums",
                  value === size ? "border-current" : "border-transparent",
                )}
              >
                {value}px
              </span>
            </button>
          ))}
        </div>
      </DrawingControls>
      <Parts
        label="Parts"
        value={part}
        onChange={setPart}
        parts={[
          {
            id: "slot",
            name: "Slot",
            value: "36%",
            text: "Its center is on the edge of the circle, at 45°. On the corner of the box, it would float away from a round avatar.",
          },
          {
            id: "initials",
            name: "Initials",
            value: "30%",
            text: "The height of the capitals, not the font size. So each font fills the circle by the same amount.",
          },
          {
            id: "cut",
            name: "Cut",
            value: "1/24",
            text: "A border in the color of the page, in whole pixels. It never gets thinner than 1px, so it stays sharp on a small avatar.",
          },
          {
            id: "ring",
            name: "Ring",
            value: "1/24 + 1/24",
            text: "A gap and a line, both outside of the avatar. The photo keeps its size when the ring comes and goes. On a small avatar, the line stays around 2px, so people still see it.",
          },
        ]}
      />
    </Drawing>
  );
}
