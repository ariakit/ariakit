// The questions of `update` about the edits that do not fit the new version.
import { isCancel, select, updateSettings } from "@clack/prompts";
import { printNote } from "./output.ts";
import type { Conflict, Plan } from "./protocol.ts";
import { StopError } from "./stop-signal.ts";
import { removeControls } from "./terminal.ts";
import { getConflictText } from "./update-text.ts";

// Without it, Ctrl+D closes the input, and the question never ends.
updateSettings({ aliases: { "\x04": "cancel" } });

type Side = NonNullable<Conflict["side"]>;

export interface SideAnswers {
  /** The side of each conflict that the person answered alone, by its path. */
  sides: Map<string, Side>;
  /** The side of all others, when the person gave one answer for all. */
  rest?: Side;
}

type Answer = Side | "all-mine" | "all-new" | "cancel";

interface GetOptionsParams {
  conflict: Conflict;
  /** This conflict, and the ones after it. */
  left: Conflict[];
  isFirst: boolean;
}

function getOptions({ conflict, left, isFirst }: GetOptionsParams) {
  const isRemoved = conflict.kind === "removed";
  const options: { value: Answer; label: string; hint?: string }[] = [
    { value: "mine", label: isRemoved ? "Keep my file" : "Keep my lines" },
    {
      value: "new",
      label: isRemoved ? "Delete my file" : "Take the new lines",
    },
  ];
  if (left.length > 1) {
    const files = isFirst
      ? `all ${left.length} files`
      : `the ${left.length} files that are left`;
    const removed = left.filter(({ kind }) => kind === "removed");
    options.push(
      { value: "all-mine", label: `Keep my lines in ${files}` },
      {
        value: "all-new",
        label: `Take the new lines in ${files}`,
        // The label does not say it, and then only Git has the file.
        hint: removed.length
          ? `deletes ${removed.map(({ path }) => path).join(", ")}`
          : undefined,
      },
    );
  }
  options.push({ value: "cancel", label: "Cancel, and write nothing" });
  return options;
}

/**
 * Shows each conflict with both sides, and asks which one the file gets. When
 * the person stops, the promise rejects as after Ctrl+C.
 */
export async function askSides(
  plan: Plan,
  signal: AbortSignal,
): Promise<SideAnswers> {
  const { conflicts, to } = plan;
  const sides: SideAnswers["sides"] = new Map();
  printNote(
    `Some of your edits do not fit version ${to}. Nothing is written before you choose. All other changes of both sides stay.`,
  );
  for (const [index, conflict] of conflicts.entries()) {
    const position =
      conflicts.length > 1 ? ` (${index + 1} of ${conflicts.length})` : "";
    const question =
      conflict.kind === "removed"
        ? `Do you want to keep ${conflict.path}?`
        : `Which lines do you want in ${conflict.path}?`;
    printNote(`\n${getConflictText(conflict, plan)}\n`);
    const answer = await select({
      message: removeControls(`${question}${position}`),
      options: getOptions({
        conflict,
        left: conflicts.slice(index),
        isFirst: index === 0,
      }).map(({ value, label, hint }) => ({
        value,
        label: removeControls(label),
        hint: hint && removeControls(hint),
      })),
      signal,
    });
    signal.throwIfAborted();
    if (isCancel(answer) || answer === "cancel") {
      throw new StopError("SIGINT", "Stopped, and nothing was written.");
    }
    if (answer === "all-mine") return { sides, rest: "mine" };
    if (answer === "all-new") return { sides, rest: "new" };
    sides.set(conflict.path, answer);
  }
  return { sides };
}
