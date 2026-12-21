/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { TEAM_SIZE } from "./license.ts";
import { getOwn } from "./object.ts";
import type { TeamAction, TeamError } from "./teams.ts";

export type AnswerState<T> =
  | { type: "loading" }
  | { type: "error"; status: number | null }
  | { type: "ready"; data: T };

async function readAnswer<T>(
  url: string,
  isAnswer: (value: unknown) => value is T,
  signal: AbortSignal,
): Promise<AnswerState<T>> {
  try {
    const response = await fetch(url, { signal });
    const { ok, status } = response;
    const body: unknown = ok ? await response.json() : null;
    if (isAnswer(body)) return { type: "ready", data: body };
    return { type: "error", status };
  } catch {
    return { type: "error", status: null };
  }
}

/**
 * Reads an answer of the server, fresh on each visit. A `reload` keeps the last
 * answer on the page until the next one arrives, and a `retry` does not.
 */
export function useAnswer<T>(
  url: string,
  isAnswer: (value: unknown) => value is T,
) {
  const [state, setState] = useState<AnswerState<T>>({ type: "loading" });
  const lastRead = useRef<AbortController>(null);

  // Returns nothing when a newer read started, because this answer can be older
  // than the change that the newer one is for.
  const read = useCallback(async () => {
    lastRead.current?.abort();
    const controller = new AbortController();
    lastRead.current = controller;
    const answer = await readAnswer(url, isAnswer, controller.signal);
    return controller.signal.aborted ? null : answer;
  }, [url, isAnswer]);

  useEffect(() => {
    void read().then((answer) => {
      if (!answer) return;
      setState(answer);
    });
    return () => lastRead.current?.abort();
  }, [read]);

  const reload = async () => {
    const answer = await read();
    if (!answer) return;
    setState(answer);
  };

  const retry = () => {
    setState({ type: "loading" });
    void reload();
  };

  return { state, reload, retry };
}

const teamErrorText: Record<TeamError, string> = {
  team: "You do not manage this team anymore, or the team ended.",
  email: "Enter an email address, such as ada@example.com.",
  member: "This person already has a seat.",
  full: `All ${TEAM_SIZE} places are taken. Remove a person or cancel an invitation first.`,
  send: "The invitation is saved, but we could not send the email. Send it again from the list.",
  owner: "This person does not have a seat anymore.",
  name: "Enter a name of up to 60 characters.",
  invitation: "This invitation does not work anymore. Ask for a new one.",
};

// The answer can also get lost after the change.
const UNKNOWN_ERROR_TEXT =
  "We do not know if this worked. Reload the page to check.";

export interface TeamFailure {
  error: string;
  text: string;
}

/** Sends an action of a team, and returns what went wrong, if anything. */
export async function sendTeamAction(
  action: TeamAction,
): Promise<TeamFailure | null> {
  try {
    const response = await fetch("/api/plus/team", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(action),
    });
    if (response.ok) return null;
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "error" in body) {
      const error = String(body.error);
      return {
        error,
        text: getOwn(teamErrorText, error) ?? UNKNOWN_ERROR_TEXT,
      };
    }
  } catch {
    // The text below is for this too.
  }
  return { error: "unknown", text: UNKNOWN_ERROR_TEXT };
}

/** The result of an action, as a new object for each one. */
export interface Notice {
  text: string;
}

// The page must show these changes, although the action has an error: the new
// invitation in the list, and a team that ended or has another owner.
const changingErrors = ["send", "team"];

/** Runs actions, and reads the data of the page again after each change. */
export function useTeamAction(onChange: () => Promise<void>) {
  const [notice, setNotice] = useState<Notice | null>(null);

  /** Returns the text of an error, or shows the text as the result. */
  const run = async (action: TeamAction, text: string) => {
    // So that a screen reader also reads the same result again.
    setNotice(null);
    const failure = await sendTeamAction(action);
    if (!failure || changingErrors.includes(failure.error)) {
      await onChange();
    }
    if (failure) return failure.text;
    setNotice({ text });
    return null;
  };

  return { notice, run };
}
