/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Hovercard, useHovercardStore, useStoreState } from "@ariakit/react";
import type { Point } from "@ariakit/react-components/hovercard/utils/polygon";
import {
  getElementPolygon,
  isPointInPolygon,
} from "@ariakit/react-components/hovercard/utils/polygon";
import { hovercard } from "@ariakit/ui/styles/hovercard";
import { link } from "@ariakit/ui/styles/link";
import { cx } from "clava";
import { MousePointer2Icon } from "lucide-react";
import type { PointerEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Hidden, Ink, Lines, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, useMeasure } from "../measure.ts";
import { TextLines } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";

const HEIGHT = 280;

/** Where the mouse is, and what that means for the hovercard. */
type Place = "link" | "area" | "card" | "away";

interface Mouse {
  /** The position in the stage, as a part of its size. */
  x: number;
  y: number;
  /** The last position on the link or in the area, where the area starts. */
  start: { x: number; y: number } | null;
  place: Place;
}

// Just below the link, on the way to the hovercard.
const initialMouse: Mouse = {
  x: 0.52,
  y: 0.32,
  start: { x: 0.52, y: 0.32 },
  place: "area",
};

function getLink(stage: HTMLElement) {
  return stage.querySelector("[data-part=link]");
}

function getCard(stage: HTMLElement) {
  return stage.querySelector("[role=dialog]");
}

function isInside({ left, top, right, bottom }: DOMRect, [x, y]: Point) {
  return x >= left && x <= right && y >= top && y <= bottom;
}

/** Returns the position on the screen, as in a mouse event. */
function getPoint(stage: HTMLElement, { x, y }: { x: number; y: number }) {
  const { left, top, width, height } = stage.getBoundingClientRect();
  return [left + x * width, top + y * height] satisfies Point;
}

/** Moves the mouse, and tells where it is now by the rules of `Hovercard`. */
function moveMouse(stage: HTMLElement, mouse: Mouse, x: number, y: number) {
  const card = getCard(stage);
  const link = getLink(stage);
  if (!card || !link) return mouse;
  const point = getPoint(stage, { x, y });
  if (isInside(link.getBoundingClientRect(), point)) {
    return { x, y, start: { x, y }, place: "link" } satisfies Mouse;
  }
  if (isInside(card.getBoundingClientRect(), point)) {
    return { x, y, start: null, place: "card" } satisfies Mouse;
  }
  // Each move in the area starts a new one, which is narrower.
  if (mouse.start) {
    const polygon = getElementPolygon(card, getPoint(stage, mouse.start));
    if (isPointInPolygon(point, polygon)) {
      return { x, y, start: { x, y }, place: "area" } satisfies Mouse;
    }
  }
  return { x, y, start: null, place: "away" } satisfies Mouse;
}

export default function HovercardAreaDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [mouse, setMouse] = useState(initialMouse);
  // A person who has a mouse over the drawing already sees its pointer.
  const [hasPointer, setHasPointer] = useState(false);
  const store = useHovercardStore();
  // The server can't place the hovercard, so it opens when the link is there.
  const open = useStoreState(store, (state) => !!state.anchorElement);
  const linkRef = useCallback(
    (element: HTMLElement | null) => store.setAnchorElement(element),
    [store],
  );

  const move = (x: number, y: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    setMouse((mouse) => moveMouse(stage, mouse, x, y));
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    const stage = stageRef.current;
    if (!stage) return;
    const { left, top, width, height } = stage.getBoundingClientRect();
    setHasPointer(true);
    move((event.clientX - left) / width, (event.clientY - top) / height);
  };

  const onPointerLeave = () => {
    if (!hasPointer) return;
    setHasPointer(false);
    setMouse(initialMouse);
  };

  const drawing = useMeasure(stageRef, (stage) => {
    const card = getCard(stage);
    if (!card) return null;
    const origin = stage.getBoundingClientRect();
    const { start } = mouse;
    const { timeout, showTimeout, hideTimeout } = store.getState();
    return {
      card: getBox(card, stage),
      // The same function gives the hovercard its area.
      area:
        start &&
        getElementPolygon(card, getPoint(stage, start)).map(([x, y]) => ({
          x: x - origin.left,
          y: y - origin.top,
        })),
      mouse: { x: mouse.x * origin.width, y: mouse.y * origin.height },
      showTimeout: showTimeout ?? timeout,
      hideTimeout: hideTimeout ?? timeout,
    };
  });

  return (
    <Drawing label="The area that keeps a hovercard open">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={
            drawing && (
              <Overlay
                {...drawing}
                place={mouse.place}
                hasPointer={hasPointer}
              />
            )
          }
        >
          <div
            className="relative isolate overflow-hidden"
            style={{ height: HEIGHT }}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
          >
            <p className="pt-8 text-center">
              Made by{" "}
              <span ref={linkRef} data-part="link" {...link.jsx()}>
                Kai Tanaka
              </span>
            </p>
            <Hovercard
              store={store}
              open={open}
              portal={false}
              // Far enough away to show the area between the two.
              gutter={72}
              flip={false}
              aria-label="Hovercard of Kai Tanaka"
              autoFocusOnShow={false}
              hideOnEscape={false}
              hideOnHoverOutside={false}
              hideOnInteractOutside={false}
              hideWhenAnchorHidden={false}
              // With the page as a part of it, it isn't above the menu of the
              // site, which then closes on Escape.
              getPersistentElements={() => [document.body]}
              {...hovercard.jsx({
                className: cx(
                  // Without a transition, the marks follow the card at once.
                  "flex w-52 items-center gap-3 transition-none sm:w-64",
                  mouse.place === "away" && "opacity-30",
                ),
              })}
            >
              <div
                aria-hidden
                className="size-10 shrink-0 rounded-full bg-current opacity-12 forced-color-adjust-none"
              />
              <TextLines
                lines={2}
                className="min-w-0 flex-1 forced-color-adjust-none"
              />
            </Hovercard>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="sm:grid-cols-2">
        <Range
          label="Mouse across"
          min={0}
          max={100}
          value={Math.round(mouse.x * 100)}
          format={(value) => `${value}%`}
          onChange={(value) => move(value / 100, mouse.y)}
        />
        <Range
          label="Mouse down"
          min={0}
          max={100}
          value={Math.round(mouse.y * 100)}
          format={(value) => `${value}%`}
          onChange={(value) => move(mouse.x, value / 100)}
        />
        <p
          role="status"
          className="ak-ink-80 min-h-10 text-sm sm:col-span-full"
        >
          {drawing && <Result {...drawing} place={mouse.place} />}
        </p>
      </DrawingControls>
    </Drawing>
  );
}

interface PlaceProps {
  card: Box;
  area: { x: number; y: number }[] | null;
  mouse: { x: number; y: number };
  place: Place;
  showTimeout: number;
  hideTimeout: number;
}

function Result({ place, showTimeout, hideTimeout }: PlaceProps) {
  if (place === "link") {
    return (
      <>The card opens when the mouse is on the link for {showTimeout}ms.</>
    );
  }
  if (place === "card") {
    return <>The card stays open while the mouse is on it.</>;
  }
  if (place === "area") {
    return (
      <>
        In this <Ink tone="space">area</Ink>, the mouse is on its way to the
        card, so the card stays open. It closes {hideTimeout}ms after the mouse
        stops here.
      </>
    );
  }
  return (
    <>
      The mouse goes another way, so the card closes after {hideTimeout}ms,
      unless the mouse is on the link or on the card again before that.
    </>
  );
}

interface OverlayProps extends PlaceProps {
  hasPointer: boolean;
}

function Overlay(props: OverlayProps) {
  const { card, area, mouse, place, hasPointer } = props;
  const path = area?.map(({ x, y }) => `${x} ${y}`).join("L");
  const labels: Record<Place, string> = {
    link: `opens after ${props.showTimeout}ms`,
    area: "stays open",
    card: "stays open",
    away: `closes after ${props.hideTimeout}ms`,
  };
  return (
    <>
      <Lines>
        {path && (
          <path
            d={`M${path}Z`}
            className="fill-secondary/10 stroke-secondary"
          />
        )}
        {place === "away" && <Hidden box={card} />}
      </Lines>
      <Tag
        x={(card.left + card.right) / 2}
        y={card.bottom + 18}
        tone={place === "link" ? "guide" : "space"}
      >
        {labels[place]}
      </Tag>
      {!hasPointer && (
        <MousePointer2Icon
          className="absolute size-5 fill-(--ak-layer)"
          style={{ left: mouse.x - 4, top: mouse.y - 4 }}
        />
      )}
    </>
  );
}
