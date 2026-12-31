/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useSafeLayoutEffect } from "@ariakit/react-utils";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

const LINE_TIME = 800;
/** The time from the start of the first line to the start of the last one. */
const LINES_TIME = 250;
/** The values follow once most of the lines are there. */
const TEXT_DELAY = 450;
const TEXT_TIME = 350;
/** The part of a drawing that has to show before it draws its marks. */
const VISIBLE_PART = 0.4;

const lineTiming = {
  duration: LINE_TIME,
  // The line answers the scroll at once, and slows down where it ends. A
  // steeper curve would jump over a long line in a few frames.
  easing: "cubic-bezier(0.25, 0.46, 0.45, 0.94)",
  fill: "backwards",
} satisfies KeyframeAnimationOptions;

function drawLine(line: SVGGeometryElement, delay: number) {
  const timing = { ...lineTiming, delay };
  const length = line.getTotalLength();
  if (!length || getComputedStyle(line).stroke === "none") {
    // Without a last keyframe, the mark ends with the opacity that it has.
    line.animate([{ opacity: 0, offset: 0 }], timing);
    return;
  }
  if (line.hasAttribute("stroke-dasharray")) {
    // One dash as long as the line would replace its own dashes, so they grow
    // in their places.
    line.animate([{ strokeDasharray: "0 6", opacity: 0, offset: 0 }], timing);
    return;
  }
  const strokeDasharray = `${length} ${length}`;
  line.animate(
    [
      { strokeDasharray, strokeDashoffset: length },
      { strokeDasharray, strokeDashoffset: 0 },
    ],
    timing,
  );
}

/** Draws the marks in an element one after the other, then their values. */
function drawMarks(container: Element) {
  const lines = Array.from(
    container.querySelectorAll<SVGGeometryElement>(
      "svg :is(line, path, rect, circle)",
    ),
  ).filter((line) => !line.closest("pattern"));
  const bars = container.querySelectorAll("[data-mark='bar']");
  const texts = container.querySelectorAll("[data-mark='text']");
  lines.forEach((line, index) => {
    drawLine(line, (LINES_TIME * index) / lines.length);
  });
  bars.forEach((bar, index) => {
    bar.animate([{ scale: "0 1", offset: 0 }], {
      ...lineTiming,
      delay: (LINES_TIME * index) / bars.length,
    });
  });
  for (const text of texts) {
    text.animate([{ opacity: 0, offset: 0 }], {
      delay: TEXT_DELAY,
      duration: TEXT_TIME,
      easing: "ease-out",
      fill: "backwards",
    });
  }
}

function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Tells when a person can see enough of a drawing to follow how its marks are
 * drawn. It stays true from then on.
 */
export function useSeen(figureRef: RefObject<HTMLElement | null>) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const figure = figureRef.current;
    if (!figure) return;
    // The controls below the box can be taller than the box.
    const box = figure.querySelector("[data-drawing-box]") ?? figure;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry?.isIntersecting) return;
        const { top, height } = entry.boundingClientRect;
        const part =
          entry.intersectionRect.height / Math.min(height, innerHeight);
        // A person who comes from below sees the controls first, and they have
        // to show what they change.
        const waits = top >= 0 && !prefersReducedMotion();
        if (waits && part < VISIBLE_PART) return;
        observer.disconnect();
        setSeen(true);
      },
      { threshold: Array.from({ length: 21 }, (_, index) => index / 20) },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [figureRef]);
  return seen;
}

/**
 * Draws the marks in an element the first time that they show, once a person
 * sees the drawing. Later marks, such as the ones of another part, show at
 * once, so the controls stay quick.
 */
export function useEntrance(ref: RefObject<HTMLElement | null>, seen: boolean) {
  const drawnRef = useRef(false);
  // The marks come with a later render, once the drawing measured them.
  useSafeLayoutEffect(() => {
    const element = ref.current;
    if (!seen || !element || drawnRef.current) return;
    if (!element.querySelector("svg, [data-mark]")) return;
    drawnRef.current = true;
    if (prefersReducedMotion()) return;
    drawMarks(element);
  });
}
