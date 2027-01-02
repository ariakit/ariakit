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
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { IconCirclePlus } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Corner, Hatch, Ink, Lines, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import {
  getBox,
  getRadius,
  getRem,
  getScale,
  getTextBox,
  round,
  useMeasure,
  useWidth,
} from "../measure.ts";
import { Stage } from "../stage.react.tsx";

/** Half the height of the button in rem, which is the radius of a pill. */
const PILL = 1.25;

export default function ButtonRoundEndDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [radius, setRadius] = useState(PILL);
  const width = useWidth(stageRef, 702);
  const rem = useMeasure(stageRef, getRem) ?? 16;
  const scale = getScale(width, 11 * rem, 3.5);

  const drawing = useMeasure(stageRef, (stage) => {
    const button = stage.querySelector("button");
    const icon = button?.querySelector(".ui-slot-frame-slot");
    const label = button?.querySelector(".ui-button-label");
    if (!button || !icon || !label) return null;
    const room = getComputedStyle(button).getPropertyValue("--px-round");
    return {
      button: getBox(button, stage),
      icon: getBox(icon, stage),
      text: getTextBox(label, stage),
      radius: getRadius(button),
      room: Number.parseFloat(room) || 0,
    };
  });
  const props = drawing && { ...drawing, scale };

  return (
    <Drawing label="The space at the round ends of a button, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={props && <Overlay {...props} />}>
          <div
            className="grid place-items-center overflow-clip"
            style={{ height: `${2 * PILL * scale + 7}rem` }}
          >
            <div style={{ transform: `scale(${scale})` }}>
              <Button
                $lightnessPush
                // Forced colors would add an edge, which takes room.
                $border={false}
                $rounded={`${radius}rem`}
                // On by default with $rounded="full".
                $balanceRoundEnds
              >
                <ButtonSlot aria-hidden>
                  <IconCirclePlus />
                </ButtonSlot>
                <ButtonLabel>New project</ButtonLabel>
              </Button>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="sm:grid-cols-2">
        <Range
          label="Radius"
          min={0}
          max={PILL}
          step={PILL / 10}
          value={radius}
          format={(value) => `${round(value * rem)}px`}
          onChange={setRadius}
        />
        <DrawingStatus>{props && <Result {...props} />}</DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface RoundEndProps {
  button: Box;
  icon: Box;
  text: Box;
  /** The radius of the corners, in pixels before the zoom. */
  radius: number;
  /** What the round end adds beside the text, in pixels before the zoom. */
  room: number;
  scale: number;
}

/** Returns the lengths in pixels before the zoom. */
function getLengths({ button, icon, text, room, scale }: RoundEndProps) {
  const after = (button.right - text.right) / scale;
  return {
    icon: round((icon.left - button.left) / scale),
    after: round(after),
    plain: round(after - room),
    room: round(room),
  };
}

function Result(props: RoundEndProps) {
  const { icon, after, plain, room } = getLengths(props);
  if (!room) {
    return (
      <>
        Square corners cut nothing off, so the text is{" "}
        <Ink tone="space">{plain}px</Ink> from the side, and the icon{" "}
        <Ink tone="guide">{icon}px</Ink>.
      </>
    );
  }
  return (
    <>
      The text moves in by <Ink tone="space">{room}px</Ink>, from {plain}px to{" "}
      {after}px. The icon stays <Ink tone="guide">{icon}px</Ink> from the side.
    </>
  );
}

function Overlay(props: RoundEndProps) {
  const { button, icon, text, radius, scale } = props;
  const lengths = getLengths(props);
  const plain = button.right - (button.right - text.right - props.room * scale);
  return (
    <>
      <Lines>
        <Hatch
          box={{ ...icon, left: button.left, width: icon.left - button.left }}
          tone="guide"
        />
        <Hatch
          box={{
            left: plain,
            top: button.top,
            width: button.right - plain,
            height: button.height,
          }}
          tone="quiet"
        />
        <Hatch
          box={{
            left: text.right,
            top: button.top,
            width: plain - text.right,
            height: button.height,
          }}
        />
        <Corner box={button} radius={radius * scale} side="top" circle />
      </Lines>
      <Tag
        x={(button.left + icon.left) / 2}
        y={button.bottom + 18}
        tone="guide"
      >
        {lengths.icon}
      </Tag>
      {lengths.room > 0 && (
        <Tag x={(text.right + plain) / 2} y={button.top - 18}>
          {lengths.room}
        </Tag>
      )}
      <Tag x={(plain + button.right) / 2} y={button.bottom + 18} tone="quiet">
        {lengths.plain}
      </Tag>
    </>
  );
}
