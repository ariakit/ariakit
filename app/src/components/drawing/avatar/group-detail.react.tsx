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
  AvatarGroup,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, px, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const people = [
  { initials: "HK", hue: "magenta" },
  { initials: "TB", hue: "blue" },
  { initials: "RD", hue: "green" },
  { initials: "MC", hue: "orange" },
] as const;

export default function AvatarGroupDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(48);
  const width = useWidth(stageRef, 702);
  // The group fills the same width at each size, less one avatar of overlap.
  const drawn = Math.min(128, (width - 48) / 3.625);
  const scale = drawn / size;
  const drawing = useMeasure(stageRef, (stage) => {
    const avatars = stage.querySelectorAll(".ui-avatar");
    return Array.from(avatars, (avatar) => getBox(avatar, stage));
  });
  const [first, second] = drawing ?? [];
  const line = Math.max(2, size / 16);
  const overlay = drawing && first && second && (
    <>
      <Lines>
        {drawing.map((avatar, index) => (
          <circle
            key={index}
            cx={(avatar.left + avatar.right) / 2}
            cy={(avatar.top + avatar.bottom) / 2}
            r={avatar.width / 2}
            fill="none"
            strokeDasharray="3 3"
            className="stroke-brand"
          />
        ))}
        <circle
          cx={(second.left + second.right) / 2}
          cy={(second.top + second.bottom) / 2}
          r={second.width / 2 + line * scale}
          fill="none"
          className="stroke-secondary"
        />
        <Guide
          x={second.left}
          tone="space"
          from={first.top - 12}
          to={first.bottom + 30}
        />
        <Guide
          x={first.right}
          tone="space"
          from={first.top - 12}
          to={first.bottom + 30}
        />
        <Span from={second.left} to={first.right} at={first.bottom + 24} />
      </Lines>
      <Tag x={first.right + 8} y={first.bottom + 24} anchor="start">
        {Math.round(((first.right - second.left) / scale) * 10) / 10}px, an
        eighth
      </Tag>
    </>
  );
  return (
    <Drawing label="The overlap in a group of avatars, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div className="grid h-65 place-items-center">
            <div
              style={{
                width: size * 3.625,
                height: size,
                transform: `scale(${scale})`,
              }}
            >
              <AvatarGroup $size={`${size}px`}>
                {people.map(({ initials, hue }) => (
                  <Avatar key={initials} $layer="brand" $hue={hue}>
                    {initials}
                  </Avatar>
                ))}
              </AvatarGroup>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Size of the group"
          min={24}
          max={96}
          step={8}
          value={size}
          format={px}
          onChange={setSize}
        />
      </DrawingControls>
    </Drawing>
  );
}
