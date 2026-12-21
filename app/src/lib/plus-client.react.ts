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
  answered: "This invitation is not open anymore.",
  invitation: "This invitation does not work anymore. Ask for a new one.",
};

// The answer can also get lost after the change.
const UNKNOWN_ERROR_TEXT =
  "We do not know if this worked. Reload the page to check.";

interface TeamFailure {
  error: TeamError | "unknown";
  text: string;
}

function isTeamError(value: unknown): value is TeamError {
  return typeof value === "string" && Object.hasOwn(teamErrorText, value);
}

/** Sends an action of a team, and returns what went wrong, if anything. */
async function sendTeamAction(action: TeamAction): Promise<TeamFailure | null> {
  try {
    const response = await fetch("/api/plus/team", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(action),
    });
    if (response.ok) return null;
    const body: unknown = await response.json();
    const error =
      body && typeof body === "object" && "error" in body ? body.error : null;
    if (isTeamError(error)) return { error, text: teamErrorText[error] };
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
const changingErrors: TeamFailure["error"][] = ["send", "team"];

// Another person changed the list before. The row with the button is gone from
// the new list, so the result shows the text of the error.
const goneErrors: TeamFailure["error"][] = ["owner", "answered", "invitation"];

/**
 * Runs actions, and reads the data of the page again after each change. Pass
 * the other errors after which the row with the button is gone.
 */
export function useTeamAction(
  onChange: () => Promise<void>,
  otherGoneErrors: TeamFailure["error"][] = [],
) {
  const [notice, setNotice] = useState<Notice | null>(null);

  /**
   * Returns the text of an error. After a success, it shows the text of the
   * result, or calls the function, such as to open another page.
   */
  const run = async (action: TeamAction, result: string | (() => void)) => {
    // So that a screen reader also reads the same result again.
    setNotice(null);
    const failure = await sendTeamAction(action);
    if (!failure) {
      if (typeof result === "function") {
        result();
        return null;
      }
      await onChange();
      setNotice({ text: result });
      return null;
    }
    const { error, text } = failure;
    const gone = goneErrors.includes(error) || otherGoneErrors.includes(error);
    if (gone || changingErrors.includes(error)) {
      await onChange();
    }
    if (!gone) return text;
    setNotice({ text });
    return null;
  };

  return { notice, run };
}
