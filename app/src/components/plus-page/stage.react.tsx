/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ReactNode } from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { FlowValue } from "./flow.react.tsx";
import { FlowContext, useFlow } from "./flow.react.tsx";
import { focusPart, hasFocus, scrollPage, showPart } from "./focus.ts";

/** How long the box takes to get the height of the next step. */
const GROW_TIME = 380;
const FADE_OUT_TIME = 120;
const growEasing = "cubic-bezier(0.2, 0, 0, 1)";

function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface LeavingStep {
  key: number;
  children: ReactNode;
  flow: FlowValue;
  /** The height of the step in pixels, before the next one came. */
  height: number;
}

export interface StageProps {
  /** Changes with the step. */
  id: string;
  children: ReactNode;
}

/**
 * The place of a step in its box. The step before it stays for a moment and
 * fades out where it was, while the box goes to the height of the next one.
 */
export function Stage({ id, children }: StageProps) {
  const flow = useFlow();
  const rootRef = useRef<HTMLDivElement>(null);
  const leavingRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<HTMLDivElement>(null);
  // Counts the steps, because a person can go back to a step before it is gone.
  // With its id as the key, the page would show the element that faded out.
  const [shown, setShown] = useState({ id, key: 0 });
  const { key } = shown;
  const latest = useRef<LeavingStep>({ key, children, flow, height: 0 });
  const [leaving, setLeaving] = useState<LeavingStep | null>(null);
  if (shown.id !== id) {
    setShown({ id, key: key + 1 });
    // The step before this render, which the parent does not have anymore.
    // oxlint-disable-next-line react/refs
    setLeaving(prefersReducedMotion() ? null : { ...latest.current });
  }

  useLayoutEffect(() => {
    const { height } = latest.current;
    latest.current = { key, children, flow, height };
  });
  // Each step is a new element, which the page keeps while it leaves.
  const setStep = useCallback((step: HTMLDivElement | null) => {
    stepRef.current = step;
    if (!step) return;
    const readHeight = () => {
      if (stepRef.current !== step) return;
      latest.current.height = step.getBoundingClientRect().height;
    };
    readHeight();
    const observer = new ResizeObserver(readHeight);
    observer.observe(step);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const old = leavingRef.current;
    const step = stepRef.current;
    if (!leaving) return;
    if (!root || !old || !step) return;
    const height = step.getBoundingClientRect().height;
    if (Math.abs(height - leaving.height) >= 1) {
      // The box is a flex item, which takes its size from these and not from
      // the height.
      const sizes = [`${leaving.height}px`, `${height}px`];
      root.animate(
        { minHeight: sizes, maxHeight: sizes },
        { duration: GROW_TIME, easing: growEasing },
      );
    }
    // It can still fade in.
    old.animate(
      { opacity: [getComputedStyle(old).opacity, 0] },
      { duration: FADE_OUT_TIME, fill: "forwards" },
    );
    step.animate(
      { opacity: [0, 1] },
      {
        duration: 260,
        delay: FADE_OUT_TIME,
        fill: "backwards",
        easing: "ease-out",
      },
    );
    const timer = setTimeout(() => setLeaving(null), FADE_OUT_TIME);
    return () => clearTimeout(timer);
  }, [leaving]);

  return (
    <div
      ref={rootRef}
      data-stage
      // The margin leaves room for the focus rings at the edges.
      className="relative flex min-w-0 flex-1 flex-col overflow-clip [overflow-clip-margin:0.5rem]"
    >
      {leaving && (
        <div
          key={leaving.key}
          ref={leavingRef}
          inert
          data-leaving
          className="absolute inset-x-0 top-0 flex flex-col"
          // Its content is in the middle of this height. With another one, it
          // would jump before it fades out.
          style={{ height: leaving.height }}
        >
          {/* An answer about the next step must not change this one. */}
          <FlowContext value={{ ...leaving.flow, left: true }}>
            {leaving.children}
          </FlowContext>
        </div>
      )}
      <div key={key} ref={setStep} className="flex flex-1 flex-col">
        <FlowContext value={flow}>{children}</FlowContext>
      </div>
    </div>
  );
}

interface UseStepFocusOptions {
  /** The step belongs to something at the top of the page. */
  toTop?: boolean;
}

/**
 * Returns a ref for the box of the steps. The page follows the person to the
 * next step. Most of the time, all steps are at the same place, and nothing
 * scrolls.
 */
export function useStepFocus(
  id: string,
  { toTop = false }: UseStepFocusOptions = {},
) {
  const ref = useRef<HTMLDivElement>(null);
  const lastId = useRef(id);
  useEffect(() => {
    if (id === lastId.current) return;
    lastId.current = id;
    const box = ref.current;
    if (!box) return;
    if (toTop) {
      scrollPage(0);
    } else {
      showPart(box);
    }
    // The step can focus its own field. The page cannot look into the frame
    // with Stripe's fields, so the box gets the focus, and the next Tab goes to
    // the first field. The control that had the focus can be in the top bar,
    // which changes after this.
    const frame = requestAnimationFrame(() => {
      if (hasFocus()) return;
      focusPart(box);
    });
    return () => cancelAnimationFrame(frame);
  }, [id, toTop]);
  return ref;
}
