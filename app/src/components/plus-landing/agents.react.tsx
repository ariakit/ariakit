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
import type { ComponentProps } from "react";
import { useId } from "react";
import { agentMarks } from "#app/components/plus-page/agent-icons.react.tsx";

export type AgentName = "claude" | "chatgpt" | "gemini";

const marks: Record<AgentName, string> = {
  claude: agentMarks["claude-code"],
  chatgpt: agentMarks.codex,
  gemini:
    "M12 0c.6 6.9 5.100 11.400 12 12-6.900.600-11.400 5.100-12 12-.600-6.900-5.100-11.400-12-12 6.900-.600 11.400-5.100 12-12Z",
};

export interface AgentMarkProps extends ComponentProps<"svg"> {
  agent: AgentName;
}

/** The mark of an agent, in its own colors. */
export function AgentMark({ agent, className, ...props }: AgentMarkProps) {
  const id = useId();
  const getFill = () => {
    if (agent === "claude") return "#d97757";
    if (agent === "gemini") return `url(#${id})`;
    return "currentColor";
  };
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cx("size-[1em] shrink-0", className)}
      {...props}
    >
      {agent === "gemini" && (
        <defs>
          <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#4285f4" />
            <stop offset="0.5" stopColor="#9b72cb" />
            <stop offset="1" stopColor="#d96570" />
          </linearGradient>
        </defs>
      )}
      <path fill={getFill()} fillRule="evenodd" d={marks[agent]} />
    </svg>
  );
}
