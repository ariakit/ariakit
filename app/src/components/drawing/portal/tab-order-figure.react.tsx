/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Portal } from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useRef, useState } from "react";
import { CodeLines } from "../code.react.tsx";
import type { CodeLine } from "../code.react.tsx";
import { Switch } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Arrow, Ink, Lines, Outline, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, getRadius, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

/** The space between an arrow and the buttons at its ends. */
const SPACE = 4;

interface Stop {
  name: string;
  box: Box;
}

interface OrderProps {
  message: Box & { radius: number };
  /** The buttons, in the order of the Tab key. */
  stops: Stop[];
}

/** Returns the buttons in the order in which the Tab key reaches them. */
function getOrder(preserveTabOrder: boolean) {
  return preserveTabOrder
    ? ["Archive", "Undo", "Reply"]
    : ["Archive", "Reply", "Undo"];
}

function getCode(preserveTabOrder: boolean): CodeLine[] {
  return [
    { code: "<Button>Archive</Button>" },
    {
      code: preserveTabOrder ? "<Portal preserveTabOrder>" : "<Portal>",
      tone: "guide",
    },
    { code: "Archived", depth: 1, tone: "guide" },
    { code: "<Button>Undo</Button>", depth: 1, tone: "guide" },
    { code: "</Portal>", tone: "guide" },
    { code: "<Button>Reply</Button>" },
  ];
}

export default function PortalTabOrderFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [preserveTabOrder, setPreserveTabOrder] = useState(true);
  const [portalElement, setPortalElement] = useState<HTMLElement | null>(null);

  const drawing = useMeasure(stageRef, (stage): OrderProps | null => {
    const message = stage.querySelector("[data-part=message]");
    if (!message) return null;
    const buttons = Array.from(stage.querySelectorAll("button"));
    const stops = getOrder(preserveTabOrder).flatMap((name) => {
      const button = buttons.find((button) => button.textContent === name);
      return button ? [{ name, box: getBox(button, stage) }] : [];
    });
    return {
      message: { ...getBox(message, stage), radius: getRadius(message) },
      stops,
    };
  });

  return (
    <Drawing label="The order of the Tab key with a portal">
      <DrawingBox aside={<CodeLines lines={getCode(preserveTabOrder)} />}>
        <Stage ref={stageRef} overlay={drawing && <Overlay {...drawing} />}>
          <div className="relative isolate min-h-56 px-4 pt-10 text-sm sm:px-8">
            <div className="flex gap-8">
              <Button $lightnessPush>Archive</Button>
              {portalElement && (
                <Portal
                  // A new portal for each value, as in an app, where the prop
                  // doesn't change.
                  key={String(preserveTabOrder)}
                  preserveTabOrder={preserveTabOrder}
                  portalElement={portalElement}
                >
                  <Frame
                    data-part="message"
                    $layer
                    $lighten
                    $border
                    $rounded="xl"
                    $p={2}
                    className="flex items-center gap-3 ps-4 shadow-lg"
                  >
                    Archived
                    <Button $lightnessPush>Undo</Button>
                  </Frame>
                </Portal>
              )}
              <Button $lightnessPush>Reply</Button>
            </div>
            {/* The end of this page, with the content of the portal. */}
            <div
              ref={setPortalElement}
              className="absolute inset-e-4 bottom-10 sm:inset-e-8"
            />
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Switch
          label="preserveTabOrder"
          checked={preserveTabOrder}
          onChange={setPreserveTabOrder}
        />
        <p role="status" className="ak-ink-80 min-h-10 text-sm">
          The <Ink tone="space">Tab key</Ink> goes to{" "}
          {getOrder(preserveTabOrder).slice(0, -1).join(", ")}, and then{" "}
          {getOrder(preserveTabOrder).at(-1)}.{" "}
          {preserveTabOrder
            ? "It follows the code, because Undo comes after Archive there."
            : "It follows the page, because the portal is at its end."}
        </p>
      </DrawingControls>
    </Drawing>
  );
}

function getMiddle(from: number, to: number) {
  return (from + to) / 2;
}

/** Returns the corners of the way from a button to the next one. */
function getWay(from: Stop, to: Stop, message: Box) {
  const fromX = getMiddle(from.box.left, from.box.right);
  const toX = getMiddle(to.box.left, to.box.right);
  const middle = getMiddle(from.box.top, from.box.bottom);
  // The two ways of Undo are next to each other, so they never cross.
  const offset = 8;
  if (to.name === "Undo") {
    const lane = message.top - 20;
    return [
      { x: fromX, y: from.box.bottom + SPACE },
      { x: fromX, y: lane },
      { x: toX - offset, y: lane },
      { x: toX - offset, y: message.top - SPACE },
    ];
  }
  if (from.name === "Undo") {
    const lane = message.top - 36;
    return [
      { x: fromX + offset, y: message.top - SPACE },
      { x: fromX + offset, y: lane },
      { x: toX, y: lane },
      { x: toX, y: to.box.bottom + SPACE },
    ];
  }
  return [
    { x: from.box.right + SPACE, y: middle },
    { x: to.box.left - SPACE, y: middle },
  ];
}

function Overlay({ message, stops }: OrderProps) {
  return (
    <>
      <Lines>
        <Outline box={message} radius={message.radius} />
        {stops.map((stop, index) => {
          const next = stops[index + 1];
          if (!next) return null;
          return <Arrow key={stop.name} points={getWay(stop, next, message)} />;
        })}
      </Lines>
      {stops.map(({ name, box }, index) => (
        <Tag
          key={name}
          x={getMiddle(box.left, box.right)}
          y={name === "Undo" ? message.bottom + 14 : box.top - 14}
        >
          {index + 1}
        </Tag>
      ))}
    </>
  );
}
