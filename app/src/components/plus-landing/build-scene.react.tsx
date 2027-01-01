/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { cx } from "clava";
import type { RefObject } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentName } from "./agents.react.tsx";
import { AgentMark } from "./agents.react.tsx";
import type { PartName, TripState } from "./trip-app.react.tsx";
import { TripApp } from "./trip-app.react.tsx";
import { days, packing } from "./trip-data.ts";

const agentNames: AgentName[] = ["claude", "chatgpt", "gemini"];

interface Work {
  part: PartName;
  label: string;
}

/** What each agent builds, one after the other. */
const fullWork: Record<AgentName, Work[]> = {
  claude: [
    { part: "cover", label: "Adds Avatar Group" },
    { part: "days", label: "Adds Segmented Control" },
    { part: "stops", label: "Adds Badge" },
  ],
  chatgpt: [
    { part: "map", label: "Draws the map" },
    { part: "budget", label: "Adds Rolling Number" },
    { part: "packing", label: "Adds Checkbox" },
  ],
  gemini: [
    { part: "nav", label: "Adds Nav" },
    { part: "trips", label: "Adds List" },
  ],
};

/** Without the sidebar, Gemini takes the last part of ChatGPT. */
const compactWork: Record<AgentName, Work[]> = {
  claude: fullWork.claude,
  chatgpt: fullWork.chatgpt.slice(0, 2),
  gemini: fullWork.chatgpt.slice(2),
};

// They do not start or end a part in the same moment.
const schedule: { agent: AgentName; at: number }[] = [
  { agent: "claude", at: 1700 },
  { agent: "gemini", at: 2300 },
  { agent: "chatgpt", at: 3000 },
  { agent: "claude", at: 4000 },
  { agent: "gemini", at: 4700 },
  { agent: "chatgpt", at: 5300 },
  { agent: "claude", at: 6400 },
  { agent: "chatgpt", at: 7000 },
];

const allDone: Record<AgentName, number> = { claude: 3, chatgpt: 3, gemini: 3 };
const notStarted: Record<AgentName, number> = {
  claude: 0,
  chatgpt: 0,
  gemini: 0,
};

const startState: TripState = {
  day: "thu",
  travelers: 4,
  packed: ["Hiking boots"],
};

/** What each agent tries once, to check its work. Then all of them leave. */
const checks: {
  agent: AgentName;
  part: PartName;
  label: string;
  act: (state: TripState) => TripState;
}[] = [
  {
    agent: "claude",
    part: "days",
    label: "Checks the days",
    act: (state) => {
      const index = days.findIndex(({ id }) => id === state.day);
      return { ...state, day: days[(index + 1) % days.length]?.id ?? "thu" };
    },
  },
  {
    agent: "chatgpt",
    part: "budget",
    label: "Checks the total",
    act: (state) => ({ ...state, travelers: 3 }),
  },
  {
    agent: "gemini",
    part: "packing",
    label: "Checks the list",
    act: (state) => {
      const next = packing.find(({ name }) => !state.packed.includes(name));
      return { ...state, packed: next ? [...state.packed, next.name] : [] };
    },
  },
];

interface Point {
  x: number;
  y: number;
}

/** Follows the parts, so that each cursor is at the part of its agent. */
function usePartPoint(sceneRef: RefObject<HTMLDivElement | null>) {
  return useCallback(
    (part: PartName | null): Point | null => {
      const scene = sceneRef.current;
      if (!scene || !part) return null;
      const box = scene.getBoundingClientRect();
      const element = scene.querySelector(`[data-trip-part="${part}"]`);
      const target = element?.getBoundingClientRect();
      // Its part does not show on a small screen.
      if (!target?.width) return null;
      // The label of the cursor needs room on a small screen.
      const start = box.width < 640 ? 0.3 : 0.5;
      return {
        x: target.left - box.left + target.width * start,
        y: target.top - box.top + target.height * 0.55,
      };
    },
    [sceneRef],
  );
}

interface CursorProps {
  agent: AgentName;
  point: Point | null;
  label: string;
  quiet: boolean;
}

/** The surface of a tooltip, so that only the mark of the agent has a color. */
function Cursor({ agent, point, label, quiet }: CursorProps) {
  return (
    <div
      aria-hidden
      className={cx(
        "pointer-events-none absolute top-0 left-0 z-5 transition-[translate,opacity] duration-800 ease-[cubic-bezier(0.5,0,0.15,1)] motion-reduce:transition-none",
        (!point || quiet) && "opacity-0",
      )}
      style={{ translate: point ? `${point.x}px ${point.y}px` : undefined }}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5 fill-(--ak-text) stroke-(--ak-layer)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      >
        <path d="M3 3l7.500 18 2.700-7.800L21 10.500z" />
      </svg>
      <span className="ms-4 flex w-max items-center gap-2 rounded-lg bg-(--ak-text) px-2.5 py-1.5 text-[0.8125rem] font-medium text-(--ak-layer)">
        <AgentMark agent={agent} className="text-base" />
        {label}
      </span>
    </div>
  );
}

export interface BuildSceneProps {
  /** Leaves out the sidebar, for a page that is not about it. */
  compact?: boolean;
}

/**
 * Agents that build an app together. The page starts as empty boxes, and each
 * box fills once an agent was there. After one check of their work, the agents
 * leave, and nothing moves on its own.
 */
export function BuildScene({ compact }: BuildSceneProps) {
  const work = compact ? compactWork : fullWork;
  const sceneRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(allDone);
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [state, setState] = useState(startState);
  const [check, setCheck] = useState(-1);
  const [points, setPoints] = useState<
    Partial<Record<AgentName, Point | null>>
  >({});
  const getPoint = usePartPoint(sceneRef);
  // The agents leave after the last check, or when a visitor takes the app.
  const running = phase === "running" && check < checks.length;
  const ready = agentNames.every(
    (agent) => progress[agent] >= work[agent].length,
  );

  useEffect(() => {
    // The app is there from the start then.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timers: number[] = [];
    // Until this frame, the styles hide the app that the server sent. A page in
    // the background gets no frame, so the agents wait for the visitor.
    const frame = requestAnimationFrame(() => {
      setProgress(notStarted);
      setPhase("running");
      timers = schedule.map(({ agent, at }) =>
        window.setTimeout(() => {
          setProgress((value) => ({ ...value, [agent]: value[agent] + 1 }));
        }, at),
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    if (!running || !ready) return;
    const interval = setInterval(() => setCheck((value) => value + 1), 1900);
    return () => clearInterval(interval);
  }, [running, ready]);

  const activeCheck = checks[check];

  useEffect(() => {
    if (!running) return;
    if (!activeCheck) return;
    // The change comes after the cursor arrives.
    const timer = setTimeout(() => setState(activeCheck.act), 850);
    return () => clearTimeout(timer);
  }, [activeCheck, running]);

  const getPart = useCallback(
    (agent: AgentName): PartName | null => {
      const current = work[agent][progress[agent]];
      if (current) return current.part;
      // It stays at its last part until the others are done too.
      if (!ready) return work[agent].at(-1)?.part ?? null;
      return checks.find((item) => item.agent === agent)?.part ?? null;
    },
    [progress, ready, work],
  );

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const measure = () => {
      const next: Partial<Record<AgentName, Point | null>> = {};
      for (const agent of agentNames) {
        next[agent] = getPoint(getPart(agent));
      }
      setPoints(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scene);
    return () => observer.disconnect();
  }, [getPoint, getPart]);

  const getPartState = (part: PartName) => {
    const agent = agentNames.find((name) =>
      work[name].some((item) => item.part === part),
    );
    if (!agent) return "done";
    const index = work[agent].findIndex((item) => item.part === part);
    if (index < progress[agent]) return "done";
    return index === progress[agent] ? "working" : "waiting";
  };

  // A visitor who uses the app is alone with it. One press also ends the motion
  // for a person whom it distracts. A touch that scrolls the page has no end,
  // so it is no press.
  const take = () => {
    setProgress(allDone);
    setPhase("done");
  };

  return (
    <div
      ref={sceneRef}
      data-build={phase}
      className="relative min-w-0"
      onPointerUp={take}
      onKeyDown={take}
    >
      <TripApp
        compact={compact}
        state={state}
        setState={setState}
        getPartState={getPartState}
      />
      {agentNames.map((agent) => {
        const current = work[agent][progress[agent]];
        const checking = activeCheck?.agent === agent && activeCheck.label;
        return (
          <Cursor
            key={agent}
            agent={agent}
            point={points[agent] ?? null}
            label={current?.label || checking || "Done"}
            // The one that checks its work is alone, so no label covers the
            // app.
            quiet={!running || (ready && !checking)}
          />
        );
      })}
    </div>
  );
}
