/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  IconArrowUp,
  IconCheck,
  IconLoader2,
  IconPlus,
} from "@tabler/icons-react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { McpIcon } from "#app/icons/mcp.react.tsx";

export const prompt =
  "Use Ariakit to build an issue tracker with a command menu.";

export const answer =
  "The tracker is ready. Pick an issue, type “done”, and press Enter.";

export interface AgentStep {
  /** The tool of the MCP server. */
  tool: string;
  title: string;
  results: string[];
  code?: boolean;
}

/** What the agent reads and adds, one step after the other. */
export const agentSteps: AgentStep[] = [
  {
    tool: "list",
    title: "Finds the components",
    results: ["Combobox", "Badge", "Avatar Group", "Kbd"],
  },
  {
    tool: "read",
    title: "Reads their code",
    results: [
      "<ComboboxProvider>",
      '  <Combobox autoSelect="always" />',
      "  <ComboboxList>",
    ],
    code: true,
  },
  {
    tool: "guide",
    title: "Reads our design rules",
    results: ["Hierarchy", "States and words", "Keyboard", "Contrast"],
  },
  {
    tool: "add",
    title: "Adds them to your app",
    results: ["combobox.tsx", "badge.tsx", "avatar.tsx", "kbd.tsx"],
  },
];

export const appear =
  "transition-opacity duration-300 ease-out motion-reduce:transition-none";

/** The part of a range that is over, from 0 to 1. */
export function getPart(progress: number, from: number, to: number) {
  return Math.min(1, Math.max(0, (progress - from) / (to - from)));
}

/** A box that opens to the height of its content. */
export function Fold({
  open,
  className,
  children,
}: {
  open: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0",
        className,
      )}
    >
      <div className="min-h-0 overflow-clip">{children}</div>
    </div>
  );
}

export function UserMessage() {
  return (
    <p className="ms-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-current/8 px-4 py-2.5 text-pretty">
      {prompt}
    </p>
  );
}

function StepResults({ results, code }: AgentStep) {
  if (code) {
    return (
      <pre className="overflow-x-auto rounded-lg bg-current/5 px-3 py-2 font-mono text-[0.75rem] leading-5">
        <code>{results.join("\n")}</code>
      </pre>
    );
  }
  return (
    <ul className="flex flex-wrap gap-1.5">
      {results.map((result) => (
        <li
          key={result}
          className={cx(
            "rounded-md bg-current/7 px-2 py-1 text-xs",
            result.endsWith(".tsx") && "font-mono",
          )}
        >
          {result}
        </li>
      ))}
    </ul>
  );
}

export interface StepProps {
  step: AgentStep;
  running: boolean;
  /** Whether the results show. */
  open: boolean;
}

/** A tool call in the chat, with what it gave to the agent. */
export function Step({ step, running, open }: StepProps) {
  return (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2.5">
      <span className="grid h-7 place-items-center">
        {running ? (
          <IconLoader2
            aria-hidden
            className="size-4 text-brand motion-safe:animate-spin"
          />
        ) : (
          <IconCheck aria-hidden className="size-4 ak-ink-60" />
        )}
      </span>
      <span className="flex h-7 min-w-0 items-center gap-2">
        <span className="truncate">{step.title}</span>
        <Text
          $ink={60}
          className="flex shrink-0 items-center gap-1 font-mono text-xs"
        >
          <McpIcon className="size-3" />
          {step.tool}
        </Text>
      </span>
      <Fold open={open} className="col-start-2">
        <div className="pt-1 pb-2">
          <StepResults {...step} />
        </div>
      </Fold>
    </div>
  );
}

export interface ComposerProps {
  /** What the person typed so far. */
  text?: string;
}

/** The field of the chat. It is a picture, so nobody can type in it. */
export function Composer({ text }: ComposerProps) {
  return (
    <Frame
      $layer
      $lighten
      $border
      $rounded="2xl"
      $forceRounded
      $p={3}
      aria-hidden
      className="grid gap-3 text-start"
    >
      <span className="min-h-6">
        {text ? (
          <>
            {text}
            <span className="ms-px inline-block h-[1.1em] w-0.5 translate-y-[0.2em] bg-brand motion-safe:animate-pulse" />
          </>
        ) : (
          <Text $ink={60}>Ask for a change</Text>
        )}
      </span>
      <span className="flex items-center gap-2.5">
        <IconPlus className="size-4.5 ak-ink-60" />
        <span className="flex items-center gap-1.5 rounded-full bg-current/7 px-2.5 py-1 text-xs">
          <McpIcon className="size-3.5" />
          Ariakit
        </span>
        <span
          className={cx(
            "ms-auto grid size-8 place-items-center rounded-full transition-colors",
            text ? "bg-brand text-white" : "bg-current/10",
          )}
        >
          <IconArrowUp className="size-4.5" />
        </span>
      </span>
    </Frame>
  );
}
