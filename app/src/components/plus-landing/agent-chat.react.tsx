/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import type { ReactNode, RefObject } from "react";
import { useEffect, useRef, useState } from "react";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { AgentMark } from "./agents.react.tsx";
import {
  agentSteps,
  answer,
  appear,
  Composer,
  Fold,
  getPart,
  prompt,
  Step,
  UserMessage,
} from "./chat-parts.react.tsx";
import { Section } from "./layout.react.tsx";
import { Tracker } from "./tracker.react.tsx";

/** The windows where the scroll plays the scene. See style.css. */
const pinned =
  "(width >= 80rem) and (height >= 44rem) and (prefers-reduced-motion: no-preference)";

/** How far the visitor scrolled through the scene, from 0 to 1. */
function useTrackProgress() {
  const ref = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(1);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const pinnedQuery = matchMedia(pinned);
    let frame = 0;
    const read = () => {
      frame = 0;
      const element = ref.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const room = box.height - window.innerHeight;
      // Without the scroll, the scene shows its end.
      if (!pinnedQuery.matches || room <= 0) {
        setProgress(1);
        return;
      }
      const value = Math.min(1, Math.max(0, -box.top / room));
      setProgress(Math.round(value * 400) / 400);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(read);
    };
    read();
    // The scene goes from its end, which the server sends, to its place. It
    // shows only after that, so nobody sees the way. See style.css.
    let readyFrame = requestAnimationFrame(() => {
      readyFrame = requestAnimationFrame(() => setReady(true));
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // A visitor can ask for less motion while the page is open.
    pinnedQuery.addEventListener("change", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(readyFrame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      pinnedQuery.removeEventListener("change", onScroll);
    };
  }, []);
  return { ref, progress, ready };
}

interface TrackProps {
  ready: boolean;
  trackRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

/** Holds the scene in the window while the visitor scrolls through it. */
function Track({ trackRef, ready, children }: TrackProps) {
  return (
    <div ref={trackRef} data-scene-track={ready ? "ready" : "idle"}>
      <div data-scene-pin>{children}</div>
    </div>
  );
}

const SENT = 0.14;
const DONE = 0.88;
const stepStarts = [0.18, 0.28, 0.4, 0.5, 0.6];
const partStarts = [0.62, 0.69, 0.76, 0.83];

function getScene(progress: number) {
  const typed = Math.round(getPart(progress, 0.02, SENT) * prompt.length);
  return {
    sent: progress >= SENT,
    text: prompt.slice(0, typed),
    step: stepStarts.filter((start) => progress >= start).length - 1,
    parts: partStarts.filter((start) => progress >= start).length,
    done: progress >= DONE,
  };
}

interface PreviewPaneProps {
  parts: number;
  done: boolean;
}

function PreviewPane({ parts, done }: PreviewPaneProps) {
  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-current/10 px-5 text-sm">
        <span className="font-medium">Preview</span>
        <Text $ink={70}>{done ? "Ready" : "Building"}</Text>
      </div>
      <div
        inert={!done}
        className="relative min-h-0 flex-1 max-lg:min-h-[42rem]"
      >
        <Tracker parts={parts} />
      </div>
    </div>
  );
}

/** A chat app. The preview opens beside the chat once the agent adds code. */
export function AgentChat() {
  const { ref, progress, ready } = useTrackProgress();
  const { sent, text, step, parts, done } = getScene(progress);
  const opened = step >= 4;
  return (
    <Section
      title="From a sentence to a working UI"
      lead="Your agent finds the examples, reads their code, and adds the components to your app."
    >
      <Track trackRef={ref} ready={ready}>
        <CrosshairBox className="h-full">
          {/* The clip is inside, so the crosshairs stay whole. */}
          <div
            data-scene-content
            className="flex h-full overflow-clip max-lg:flex-col"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex h-12 shrink-0 items-center gap-2.5 px-5 text-sm">
                <AgentMark agent="claude" className="text-base" />
                <span className="font-medium">
                  {sent ? "Issue tracker" : "New chat"}
                </span>
              </div>
              <div className="mx-auto flex min-h-0 w-full max-w-[36rem] flex-1 flex-col justify-between gap-6 px-5 pt-4 pb-5">
                <div className="grid gap-5">
                  <div className={cx(appear, !sent && "opacity-0")}>
                    <UserMessage />
                  </div>
                  <ol className="grid">
                    {agentSteps.map((item, index) => (
                      <li key={item.tool}>
                        <Fold open={step >= index}>
                          <Step
                            step={item}
                            running={step === index}
                            // What a step found stays until the next one
                            // starts.
                            open={step === index}
                          />
                        </Fold>
                      </li>
                    ))}
                  </ol>
                  <Fold open={done}>
                    <p className="text-pretty">{answer}</p>
                  </Fold>
                </div>
                <div
                  className={cx(
                    "relative transition-[translate] duration-400 ease-out motion-reduce:transition-none",
                    // A new chat starts in the middle of the window.
                    !sent && "-translate-y-[min(31svh,17.5rem)]",
                  )}
                >
                  <p
                    aria-hidden
                    className={cx(
                      "absolute inset-x-0 bottom-full flex items-center justify-center gap-3 pb-7 text-3xl font-medium tracking-[-0.035em]",
                      appear,
                      sent && "opacity-0",
                    )}
                  >
                    <AgentMark agent="claude" />
                    What do we build?
                  </p>
                  <Composer text={sent ? undefined : text} />
                </div>
              </div>
            </div>
            <div
              className="shrink-0 overflow-clip transition-[width] duration-400 ease-out motion-reduce:transition-none max-lg:w-full!"
              style={{ width: opened ? "60%" : "0%" }}
            >
              {/* It has its last width from the start, so nothing in it moves
                while the pane opens. */}
              <div className="h-full border-current/10 max-lg:border-t lg:border-s lg:w-[calc(0.6*min(80rem,100vw-2*var(--app-gutter)))]">
                <PreviewPane parts={parts} done={done} />
              </div>
            </div>
          </div>
        </CrosshairBox>
      </Track>
    </Section>
  );
}
