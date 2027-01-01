/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { usePopoverStore, useStoreState } from "@ariakit/react";
import type { PopoverStoreState } from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Popover } from "@ariakit/ui/components/popover.ariakit.react";
import { useCallback, useRef, useState } from "react";
import { Choice, Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hidden, Ink, Lines, Outline } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, useMeasure } from "../measure.ts";
import { TextLines } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";

type Placement = PopoverStoreState["placement"];
type Side = "top" | "right" | "bottom" | "left";
type Alignment = "start" | "center" | "end";

const HEIGHT = 340;
/** The space that Ariakit keeps between a popover and its window. */
const EDGE_SPACE = 8;

// On a phone, the window gets smaller until the popover has room on each side
// of the button.
const windowWidth = "24rem";
const windowScale = `min(1, tan(atan2(100cqw, ${windowWidth})))`;
const windowStyle = {
  width: `max(100%, ${windowWidth})`,
  height: `calc(${HEIGHT}px / ${windowScale})`,
  transform: `scale(${windowScale})`,
};

function getPlacement(side: Side, alignment: Alignment): Placement {
  return alignment === "center" ? side : `${side}-${alignment}`;
}

function parsePlacement(placement: Placement) {
  const [side, alignment = "center"] = placement.split("-");
  return { side, alignment } as { side: Side; alignment: Alignment };
}

export default function PopoverPositionDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<Side>("bottom");
  const [alignment, setAlignment] = useState<Alignment>("start");
  const [across, setAcross] = useState(50);
  const [above, setAbove] = useState(78);
  const placement = getPlacement(side, alignment);
  const popover = usePopoverStore({ placement });
  // The server can't place the popover, so it opens when the button is there.
  const open = useStoreState(popover, (state) => !!state.anchorElement);
  const currentPlacement = useStoreState(popover, "currentPlacement");
  const buttonRef = useCallback(
    (button: HTMLButtonElement | null) => {
      popover.setAnchorElement(button);
      // Otherwise, Ariakit takes the focused element for the one that opens it,
      // such as a link in the menu of the site.
      popover.setDisclosureElement(button);
    },
    [popover],
  );

  const drawing = useMeasure(stageRef, (stage) => {
    const button = stage.querySelector("button");
    const popup = stage.querySelector("[role=dialog]");
    if (!button || !popup) return null;
    if (popup.getAnimations().length) return null;
    return {
      stage: { width: stage.clientWidth, height: stage.clientHeight },
      button: getBox(button, stage),
      popup: getBox(popup, stage),
      placement: popover.getState().currentPlacement,
    };
  });

  return (
    <Drawing label="A popover and its button in a window">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <Overlay {...drawing} wanted={placement} />}
        >
          <div className="@container" style={{ height: HEIGHT }}>
            <div
              // The marks are above the popover.
              className="relative isolate origin-top-left overflow-hidden"
              style={windowStyle}
            >
              <div
                className="absolute"
                style={{
                  top: `${above}%`,
                  left: `${across}%`,
                  translate: `${-across}% ${-above}%`,
                }}
              >
                <Button ref={buttonRef} tabIndex={-1} $lightnessPush>
                  Share
                </Button>
              </div>
              <Popover
                store={popover}
                open={open}
                portal={false}
                // The edges of the popover line up with the edges of the
                // button.
                shift={0}
                aria-label="Popover in a window"
                autoFocusOnShow={false}
                hideOnEscape={false}
                hideOnInteractOutside={false}
                // With the page as a part of it, it isn't above the menu of the
                // site, which then closes on Escape.
                getPersistentElements={() => [document.body]}
                className="w-34 text-sm sm:w-44"
              >
                {/* Without an arrow, which would move the popover along a small
                  button to point at it. */}
                <Ink tone="guide">
                  <Code>{currentPlacement}</Code>
                </Ink>
                <TextLines lines={2} className="forced-color-adjust-none" />
              </Popover>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="sm:grid-cols-2">
        <Choice
          label="Side"
          value={side}
          options={[
            { value: "top", label: "Top" },
            { value: "right", label: "Right" },
            { value: "bottom", label: "Bottom" },
            { value: "left", label: "Left" },
          ]}
          onChange={setSide}
        />
        <Choice
          label="Alignment"
          value={alignment}
          options={[
            { value: "start", label: "Start" },
            { value: "center", label: "Center" },
            { value: "end", label: "End" },
          ]}
          onChange={setAlignment}
        />
        <Range
          label="Space before the button"
          min={0}
          max={100}
          value={across}
          format={(value) => `${value}%`}
          onChange={setAcross}
        />
        <Range
          label="Space above the button"
          min={0}
          max={100}
          value={above}
          format={(value) => `${value}%`}
          onChange={setAbove}
        />
        <DrawingStatus className="sm:col-span-full">
          {drawing && <Result {...drawing} wanted={placement} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface PlaceProps {
  stage: { width: number; height: number };
  button: Box;
  popup: Box;
  /** Where the popover is. */
  placement: Placement;
  /** Where the popover would be with enough room. */
  wanted: Placement;
}

function getMiddle(from: number, to: number) {
  return (from + to) / 2;
}

/** Returns where a placement puts the popover when nothing stops it. */
function getPlace(
  placement: Placement,
  { button, popup, ...props }: PlaceProps,
) {
  const { side, alignment } = parsePlacement(placement);
  const current = parsePlacement(props.placement).side;
  // The space between the two boxes is the same on each side.
  const space = {
    top: button.top - popup.bottom,
    right: popup.left - button.right,
    bottom: popup.top - button.bottom,
    left: button.left - popup.right,
  }[current];
  const { width, height } = popup;
  const isVertical = side === "top" || side === "bottom";
  const aligned = {
    start: { left: button.left, top: button.top },
    center: {
      left: getMiddle(button.left, button.right) - width / 2,
      top: getMiddle(button.top, button.bottom) - height / 2,
    },
    end: { left: button.right - width, top: button.bottom - height },
  }[alignment];
  const before = {
    left: button.left - space - width,
    top: button.top - space - height,
  };
  const after = { left: button.right + space, top: button.bottom + space };
  const beside = side === "top" || side === "left" ? before : after;
  return {
    left: isVertical ? aligned.left : beside.left,
    top: isVertical ? beside.top : aligned.top,
    width,
    height,
  };
}

/** Tells if the popover moved along the button to stay in the window. */
function isMoved(props: PlaceProps) {
  const place = getPlace(props.placement, props);
  const { left, top } = props.popup;
  return Math.hypot(left - place.left, top - place.top) > 1;
}

function Code({ children }: { children: string }) {
  return <code className="font-mono text-[0.9em]">{children}</code>;
}

function Result(props: PlaceProps) {
  const { placement, wanted } = props;
  return (
    <>
      {/* The open popover stays there when the button gives the wanted placement
        enough room again. */}
      {placement !== wanted && (
        <>
          There was too little room for <Code>{wanted}</Code>, so the popover
          took{" "}
        </>
      )}
      {placement === wanted && "The popover opens at "}
      <Ink tone="guide">
        <Code>{placement}</Code>
      </Ink>
      .{isMoved(props) && " It moves along the button, to stay in the window."}
    </>
  );
}

/** Returns where the line that shows the alignment has to be. */
function getGuides({ button, popup, placement }: PlaceProps) {
  const { side, alignment } = parsePlacement(placement);
  const isVertical = side === "top" || side === "bottom";
  const read = (box: Box) =>
    isVertical
      ? { from: box.top, to: box.bottom, start: box.left, end: box.right }
      : { from: box.left, to: box.right, start: box.top, end: box.bottom };
  const isButtonFirst = side === "bottom" || side === "right";
  const first = read(isButtonFirst ? button : popup);
  const last = read(isButtonFirst ? popup : button);
  const { start, end } = read(button);
  if (alignment === "center") {
    const at = getMiddle(start, end);
    // Only outside the two boxes, where it covers no text.
    return [
      { isVertical, at, from: first.from - 12, to: first.from },
      { isVertical, at, from: first.to, to: last.from },
      { isVertical, at, from: last.to, to: last.to + 12 },
    ];
  }
  // The end line is on the last pixel of the button, not on the one after it.
  const at = alignment === "start" ? start : end - 1;
  return [{ isVertical, at, from: first.from, to: last.to }];
}

function Overlay(props: PlaceProps) {
  const { stage, placement, wanted } = props;
  return (
    <Lines>
      <Outline
        box={{
          left: EDGE_SPACE,
          top: EDGE_SPACE,
          width: stage.width - EDGE_SPACE * 2,
          height: stage.height - EDGE_SPACE * 2,
        }}
        tone="quiet"
        dashed
      />
      {placement !== wanted && <Hidden box={getPlace(wanted, props)} />}
      {getGuides(props).map(({ isVertical, at, from, to }) => (
        <Guide
          key={from}
          {...(isVertical ? { x: at } : { y: at })}
          from={from}
          to={to}
        />
      ))}
    </Lines>
  );
}
