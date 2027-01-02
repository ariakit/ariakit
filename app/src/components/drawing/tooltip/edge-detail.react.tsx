/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useStoreState, useTooltipStore } from "@ariakit/react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  TooltipArrow,
  TooltipPopover,
  TooltipText,
} from "@ariakit/ui/components/tooltip.ariakit.react";
import { IconBell } from "@tabler/icons-react";
import { useCallback, useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hatch, Ink, Lines, Outline, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, px, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const HEIGHT = 320;
/** The space that Ariakit keeps between a tooltip and its window. */
const EDGE_SPACE = 8;

export default function TooltipEdgeDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [across, setAcross] = useState(10);
  const [above, setAbove] = useState(72);
  const width = useWidth(stageRef, 702);
  const scale = width < 480 ? 1.5 : 2;
  // Without a TooltipAnchor, the site doesn't take this one for the tooltip
  // that a person sees now, which would show the next one without its delay.
  const tooltip = useTooltipStore();
  // The server can't place the tooltip, so it opens when the button is there.
  const open = useStoreState(tooltip, (state) => !!state.anchorElement);
  const buttonRef = useCallback(
    (button: HTMLButtonElement | null) => {
      tooltip.setAnchorElement(button);
      // Otherwise, Ariakit takes the focused element for the one that opens it,
      // such as a link in the menu of the site.
      tooltip.setDisclosureElement(button);
    },
    [tooltip],
  );

  const drawing = useMeasure(stageRef, (stage) => {
    const button = stage.querySelector("button");
    const popup = stage.querySelector(".ui-tooltip");
    const arrow = popup?.querySelector(".ui-slot-frame-floating");
    if (!button || !popup || !arrow) return null;
    if (popup.getAnimations().length) return null;
    return {
      button: getBox(button, stage),
      popup: getBox(popup, stage),
      arrow: getBox(arrow, stage),
    };
  });

  return (
    <Drawing label="A tooltip near the edges of its window, enlarged">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={
            drawing && <Overlay {...drawing} width={width} scale={scale} />
          }
        >
          <div style={{ height: HEIGHT }}>
            <div
              className="relative origin-top-left overflow-hidden"
              style={{
                width: width / scale,
                height: HEIGHT / scale,
                transform: `scale(${scale})`,
              }}
            >
              <div
                className="absolute"
                style={{
                  top: above,
                  left: `${across}%`,
                  translate: `${-across}%`,
                }}
              >
                <Button ref={buttonRef} aria-label="Alerts" $lightnessPush>
                  <ButtonSlot>
                    <IconBell aria-hidden />
                  </ButtonSlot>
                </Button>
              </div>
              <TooltipPopover
                store={tooltip}
                open={open}
                portal={false}
                // The space is the default one, but Ariakit counts it on the
                // screen, so it needs the scale.
                overflowPadding={EDGE_SPACE * scale}
                hideOnEscape={false}
                hideOnHoverOutside={false}
                hideOnInteractOutside={false}
                // With the page as a part of it, it isn't above the menu of the
                // site, which then closes on Escape.
                getPersistentElements={() => [document.body]}
              >
                <TooltipArrow />
                <TooltipText>Show all alerts</TooltipText>
              </TooltipPopover>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="sm:grid-cols-2">
        <Range
          label="Place of the button"
          min={0}
          max={100}
          value={across}
          format={(value) => `${value}%`}
          onChange={setAcross}
        />
        <Range
          label="Space above the button"
          min={0}
          max={96}
          value={above}
          format={px}
          onChange={setAbove}
        />
        <DrawingStatus className="sm:col-span-full">
          {drawing && <Result {...drawing} width={width} scale={scale} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface PlaceProps {
  button: Box;
  popup: Box;
  arrow: Box;
  width: number;
  scale: number;
}

/** Tells which side of the window stops the tooltip, if one does. */
function getStop({ popup, width, scale }: PlaceProps) {
  const start = popup.left / scale;
  const end = (width - popup.right) / scale;
  if (start < EDGE_SPACE + 1) return { side: "start", space: start };
  if (end < EDGE_SPACE + 1) return { side: "end", space: end };
  return null;
}

function getCenter(box: Box) {
  return (box.left + box.right) / 2;
}

function Result(props: PlaceProps) {
  const { button, popup, arrow, scale } = props;
  const stop = getStop(props);
  const away = Math.abs(getCenter(arrow) - getCenter(button)) / scale;
  const isBelow = popup.top > button.top;
  return (
    <>
      {stop ? (
        <>
          The tooltip stops <Ink tone="space">{px(stop.space)}</Ink> before the
          edge.{" "}
          {away < 1
            ? "Its arrow still points to the middle of the button."
            : "Its arrow stops before the round corner."}
        </>
      ) : (
        "The tooltip and its arrow are in the middle of the button."
      )}
      {isBelow &&
        " There was too little room above the button, so the tooltip shows below it."}
    </>
  );
}

function Overlay(props: PlaceProps) {
  const { button, popup, width, scale } = props;
  const stop = getStop(props);
  const room = EDGE_SPACE * scale;
  const isStart = stop?.side === "start";
  return (
    <>
      <Lines>
        <Outline
          box={{
            left: room,
            top: room,
            width: width - room * 2,
            height: HEIGHT - room * 2,
          }}
          dashed
        />
        <Guide x={getCenter(button)} tone="quiet" dashed />
        {stop && (
          <Hatch
            box={{
              left: isStart ? 0 : popup.right,
              top: popup.top,
              width: stop.space * scale,
              height: popup.height,
            }}
          />
        )}
      </Lines>
      {stop && (
        <Tag
          // The value is wider than its space, so it's above or below it, away
          // from the button.
          x={isStart ? 4 : width - 4}
          anchor={isStart ? "start" : "end"}
          y={popup.top > button.top ? popup.bottom + 10 : popup.top - 10}
        >
          {Math.round(stop.space)}
        </Tag>
      )}
    </>
  );
}
