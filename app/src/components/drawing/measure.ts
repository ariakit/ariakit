/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useEffect, useEffectEvent, useState } from "react";
import type { RefObject } from "react";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/** Reads the box of an element in pixels of the stage around it. */
export function getBox(element: Element | Range, stage: HTMLElement): Box {
  const rect = element.getBoundingClientRect();
  const origin = stage.getBoundingClientRect();
  const left = rect.left - origin.left - stage.clientLeft;
  const top = rect.top - origin.top - stage.clientTop;
  return {
    left,
    top,
    right: left + rect.width,
    bottom: top + rect.height,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Reads the box of the text in an element, which can be narrower than the
 * element, in pixels of the stage around it.
 */
export function getTextBox(element: Element, stage: HTMLElement): Box {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  return getBox(range, stage);
}

/** Returns the font size of the page in pixels. */
export function getRem(stage: HTMLElement) {
  const { fontSize } = getComputedStyle(stage.ownerDocument.documentElement);
  return Number.parseFloat(fontSize);
}

/**
 * Returns how much larger a specimen can show on a stage. It follows the font
 * of the page too, because the specimen grows with it.
 */
export function getScale(width: number, specimenWidth: number, max: number) {
  // The width can be 0 for a moment while the window gets smaller.
  const steps = Math.floor((width / specimenWidth) * 4);
  return Math.max(1, Math.min(max, steps / 4));
}

/**
 * Reads the radius of the top left corner of an element, before a transform.
 */
export function getRadius(element: Element) {
  const { borderTopLeftRadius } = getComputedStyle(element);
  return Number.parseFloat(borderTopLeftRadius) || 0;
}

/**
 * Reads a drawing from the live elements of a stage on each frame while the
 * drawing is on screen, so it follows a drag, a scroll, or a transition that no
 * event reports. The result only changes when its values do.
 */
export function useMeasure<T>(
  stageRef: RefObject<HTMLElement | null>,
  measure: (stage: HTMLElement) => T | null,
) {
  const [value, setValue] = useState<T | null>(null);
  const onMeasure = useEffectEvent(measure);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let frame = 0;
    let previous = "";
    const tick = () => {
      const next = onMeasure(stage);
      const key = JSON.stringify(next);
      if (key !== previous) {
        previous = key;
        setValue(next);
      }
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver((entries) => {
      cancelAnimationFrame(frame);
      // The last entry has the current state of the drawing.
      if (!entries.at(-1)?.isIntersecting) return;
      frame = requestAnimationFrame(tick);
    });
    // The controls and the values below the stage can be on screen without it.
    observer.observe(stage.closest("figure") ?? stage);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [stageRef]);
  return value;
}

/**
 * Follows the inner width of an element, such as the room for a specimen. The
 * server can't measure it, so it renders with the width on a large screen.
 */
export function useWidth(ref: RefObject<HTMLElement | null>, initial: number) {
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setWidth(element.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export function px(value: number) {
  return `${Math.round(value)}px`;
}

/** Rounds a length to one decimal, for a part that is drawn larger. */
export function round(value: number) {
  return Math.round(value * 10) / 10;
}
