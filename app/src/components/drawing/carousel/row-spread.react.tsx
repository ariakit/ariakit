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
  Carousel,
  CarouselScroller,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { useRef, useState } from "react";
import { Choice } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Hatch, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";
import type { Step } from "./row.react.tsx";
import {
  IntegrationCard,
  getCover,
  getNextTravel,
  getScroller,
  hasButtons,
  integrations,
} from "./row.react.tsx";

const TOP = 56;

export default function RowSpread() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>("item");
  const stageWidth = useWidth(stageRef, 1056);
  // The row is 34rem wide in the example. On a small screen it's narrower, so
  // there's room beside it for what it hides.
  const width = Math.min(544, stageWidth * 0.7);

  const drawing = useMeasure(stageRef, (stage) => {
    const scroller = getScroller(stage);
    if (!scroller) return null;
    const cover = getCover(scroller);
    const view = getBox(scroller, stage);
    return {
      view,
      clear: { from: view.left + cover.start, to: view.right - cover.end },
      cards: Array.from(scroller.children, (card) => getBox(card, stage)),
      buttons: hasButtons(scroller),
      travel: getNextTravel(scroller, step),
    };
  });

  const first = drawing?.cards[0];
  const last = drawing?.cards.at(-1);
  const overlay = drawing && first && last && (
    <>
      <Lines>
        {drawing.cards.map((card, index) => {
          // The part of each card that the row clips.
          const before = Math.min(card.right, drawing.view.left);
          const after = Math.max(card.left, drawing.view.right);
          return (
            <g key={index}>
              {before > card.left && (
                <Hidden box={card} from={card.left} to={before} />
              )}
              {after < card.right && (
                <Hidden box={card} from={after} to={card.right} />
              )}
            </g>
          );
        })}
        <Outline box={drawing.view} />
        <Guide
          x={drawing.clear.from}
          dashed
          from={TOP - 24}
          to={drawing.view.bottom}
        />
        <Guide
          x={drawing.clear.to}
          dashed
          from={TOP - 24}
          to={drawing.view.bottom}
        />
        <Span
          tone="guide"
          from={drawing.clear.from}
          to={drawing.clear.to}
          at={TOP - 18}
        />
        {drawing.buttons && drawing.travel > 0 && (
          <Travel
            from={drawing.clear.from + drawing.travel}
            to={drawing.clear.from}
            at={drawing.view.bottom + 24}
            top={drawing.view.bottom}
          />
        )}
      </Lines>
      {drawing.cards.map((card, index) => {
        // A hidden card has no text to read, so its shape has its name.
        const { view } = drawing;
        const from =
          card.left < view.left ? card.left : Math.max(card.left, view.right);
        const to =
          card.left < view.left ? Math.min(card.right, view.left) : card.right;
        if (to - from < 72) return null;
        return (
          <Tag
            key={index}
            x={(from + to) / 2}
            y={(card.top + card.bottom) / 2}
            tone="quiet"
          >
            {integrations[index]?.name}
          </Tag>
        );
      })}
      <Tag
        x={(drawing.clear.from + drawing.clear.to) / 2}
        y={TOP - 18}
        tone="guide"
      >
        clear {Math.round(drawing.clear.to - drawing.clear.from)}
      </Tag>
      {drawing.buttons && drawing.travel > 0 && (
        <Tag
          x={drawing.clear.from + drawing.travel / 2}
          y={drawing.view.bottom + 24}
        >
          next press {Math.round(drawing.travel)}
        </Tag>
      )}
      {drawing.travel === 0 && (
        <Tag
          x={(drawing.view.left + drawing.view.right) / 2}
          y={drawing.view.bottom + 24}
          tone="quiet"
        >
          end of the row
        </Tag>
      )}
    </>
  );
  return (
    <Drawing full label="A row of cards with the ones that it hides">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            className="flex justify-center"
            style={{ paddingTop: TOP, paddingBottom: 64 }}
          >
            <Carousel $kind="row" style={{ width }}>
              <CarouselScroller
                aria-label="Integrations"
                render={<ul />}
                $step={step}
                // A row that snaps settles on a card, so a step by view would
                // end before the clear part does.
                $snap={step === "item" ? "proximity" : "none"}
              >
                {integrations.map((integration) => (
                  <li key={integration.name} className="shrink-0 snap-start">
                    <IntegrationCard {...integration} />
                  </li>
                ))}
              </CarouselScroller>
            </Carousel>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-center sm:grid-cols-[auto_minmax(0,1fr)]">
        {/* The row shows its buttons under the same conditions. Without them,
            there's no press to explain. */}
        <div className="hidden any-pointer-fine:supports-[animation-timeline:scroll()]:contents">
          <Choice
            label="Step of a press"
            value={step}
            options={[
              { value: "item", label: "$step=“item”" },
              { value: "view", label: "$step=“view”" },
            ]}
            onChange={setStep}
          />
          <p role="status" className="ak-ink-80 text-sm">
            {step === "item"
              ? "A press brings the start of the next card to the edge of the clear part."
              : "A press moves the row by the clear part, so you never miss a card."}
          </p>
        </div>
        <p className="ak-ink-80 text-sm sm:col-span-full any-pointer-fine:supports-[animation-timeline:scroll()]:hidden">
          The buttons need a mouse, and a browser that can move them with the
          scroll. Without them, a swipe that ends near a card settles on it.
        </p>
      </DrawingControls>
    </Drawing>
  );
}

interface HiddenProps {
  box: { top: number; height: number };
  from: number;
  to: number;
}

/** The part of a card that the row hides. */
function Hidden({ box, from, to }: HiddenProps) {
  const part = {
    left: from,
    width: to - from,
    top: box.top,
    height: box.height,
  };
  return (
    <>
      <Hatch box={part} tone="quiet" />
      <Outline box={part} tone="quiet" dashed />
    </>
  );
}

interface TravelProps {
  from: number;
  to: number;
  at: number;
  top: number;
}

/** Shows which place of the row a press brings to the start, as an arrow. */
function Travel({ from, to, at, top }: TravelProps) {
  const y = Math.round(at) + 0.5;
  return (
    <g>
      <Guide x={from} tone="space" from={top - 12} to={at + 5} />
      <Guide x={to} tone="space" from={top} to={at + 5} />
      <path
        d={`M${from} ${y}H${to + 1}m5 -4l-5 4l5 4`}
        fill="none"
        className="stroke-secondary"
      />
    </g>
  );
}
