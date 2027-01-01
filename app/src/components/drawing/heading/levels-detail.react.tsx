/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Heading, HeadingLevel } from "@ariakit/react";
import { heading } from "@ariakit/ui/styles/heading";
import { cx } from "clava";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Range, Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardLine } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { useMeasure } from "../measure.ts";

// The title of the page is already the heading at level 1.
const levels = [2, 3, 4, 5, 6] as const;

/** The captions at both ends, which keep room for all the others. */
const results = [2, 6].flatMap((level) => [
  getResult(level, false),
  getResult(level, true),
]);

const columns = "grid grid-cols-2 gap-x-4 px-4 sm:gap-x-6";

interface RowProps {
  /** Whether the heading is in the second `HeadingLevel`. */
  nested?: boolean;
  /** Whether its line is further in, which shows that its level is deeper. */
  deeper?: boolean;
  isDiv: boolean;
  title: string;
  children: ReactNode;
}

function Row({ nested, deeper, isDiv, title, children }: RowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const heard = useMeasure(ref, ({ firstElementChild }) => {
    return firstElementChild && readHeard(firstElementChild);
  });
  return (
    <div className={columns}>
      <div ref={ref} className="grid content-start gap-1 py-3">
        <Heading
          // A new heading for each element, as in an app, where it doesn't
          // change.
          key={String(isDiv)}
          render={isDiv ? <div /> : undefined}
          // The size stays, because only the level changes.
          {...heading.jsx({ $level: nested ? 4 : 3 })}
        >
          {title}
        </Heading>
        <p className="ak-ink-80">{children}</p>
      </div>
      <div
        className={cx(
          "border-s border-(--ak-edge) py-3 ps-4 sm:ps-6",
          // On a phone, it would take one line more than without it.
          deeper && "sm:ps-10",
        )}
      >
        <span className="sr-only">Screen reader</span>
        <HeardLine heard={heard} />
      </div>
    </div>
  );
}

function getElement(level: number, isDiv: boolean) {
  return isDiv
    ? `a div with the heading role and aria-level ${level}`
    : `an h${level}`;
}

function getResult(level: number, isDiv: boolean) {
  const next = Math.min(level + 1, 6);
  const nested =
    next === level
      ? "The two in the next HeadingLevel stay at level 6, the deepest one."
      : `The two in the next HeadingLevel are at level ${next}.`;
  return `Weekend in Porto is ${getElement(level, isDiv)}. ${nested}`;
}

export default function HeadingLevelsDetail() {
  // The drawing is in a section of the page, whose heading is at level 2.
  const [level, setLevel] = useState<(typeof levels)[number]>(3);
  const [isDiv, setIsDiv] = useState(false);
  return (
    <Drawing label="What a screen reader gets from three headings">
      <DrawingBox>
        <div className="text-sm">
          <div
            aria-hidden
            className={cx(
              columns,
              "ak-ink-70 border-b border-(--ak-edge) text-xs",
            )}
          >
            <span className="py-2">On the page</span>
            <span className="border-s border-(--ak-edge) py-2 ps-4 sm:ps-6">
              Screen reader
            </span>
          </div>
          <HeadingLevel level={level}>
            <Row isDiv={isDiv} title="Weekend in Porto">
              Two days by the river.
            </Row>
            <HeadingLevel>
              <Row
                nested
                deeper={level < 6}
                isDiv={isDiv}
                title="Where to stay"
              >
                A small hotel near the bridge.
              </Row>
              <Row nested deeper={level < 6} isDiv={isDiv} title="What to eat">
                Fish soup and custard tarts.
              </Row>
            </HeadingLevel>
          </HeadingLevel>
        </div>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
          <Range
            label="level"
            min={2}
            max={6}
            value={level}
            onChange={(value) => {
              const next = levels.find((level) => level === value);
              if (next) setLevel(next);
            }}
          />
          <Switch
            label="render={<div />}"
            checked={isDiv}
            onChange={setIsDiv}
          />
        </div>
        <DrawingStatus texts={results}>{getResult(level, isDiv)}</DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
