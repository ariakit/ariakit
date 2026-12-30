import { InvalidArgumentError, Option } from "commander";
import type { Command } from "commander";
import { askSides } from "./ask-sides.ts";
import { printNote } from "./output.ts";
import type { Conflict, Plan, Result, UpdateOptions } from "./protocol.ts";
import { addPlanOptions, canAsk, runPlan } from "./run-plan.ts";
import type { PlanOptions } from "./run-plan.ts";
import {
  getConflictsText,
  getPlanText,
  getUpdateText,
  hasChanges,
} from "./update-text.ts";
import { planUpdate } from "./update.ts";

const help = `
Your edits stay. When an edit does not fit the new version, the command shows the
lines of both sides, and asks which ones to keep. To answer before it asks, or in
a script, use these options:

  --mine              keeps your lines in all files
  --new               takes the new lines in all files
  --mine button.tsx   keeps your lines in this file
  --new button.tsx    takes the new lines in this file

They work together: --mine --new button.tsx takes the new lines only in that
file. An option with a file can be there more than once. The name of the file is
enough when only one conflict has it. A longer path starts at the folder of the
project. Without an answer, a script writes nothing.

It runs the formatter and the linter that your project has installed.`;

interface UpdateCommandOptions extends PlanOptions {
  mine?: SideValue[];
  new?: SideValue[];
}

/** The path of a file, or `true` for an option without a file. */
type SideValue = string | true;

function createSideOption(name: "mine" | "new", description: string) {
  return new Option(`--${name} [file]`, description)
    .preset(true)
    .argParser((value: SideValue, values?: SideValue[]) => {
      // Such as an empty variable in a script, which must not mean all files.
      if (!value) {
        throw new InvalidArgumentError("Name a file, or leave out the value.");
      }
      return [...(values ?? []), value];
    });
}

/** Paths have a `/` in `ariakit.json` and in the plan, also on Windows. */
function getPaths(values: SideValue[] = []) {
  const paths = values.filter((value) => value !== true);
  if (process.platform !== "win32") return paths;
  return paths.map((path) => path.replaceAll("\\", "/"));
}

type Sides = Required<Pick<UpdateOptions, "mine" | "new">> &
  Pick<UpdateOptions, "rest">;

function getSides(options: UpdateCommandOptions): Result<Sides> {
  const isAllMine = !!options.mine?.includes(true);
  const isAllNew = !!options.new?.includes(true);
  if (isAllMine && isAllNew) {
    const message = "Only one of --mine and --new can be without a file.";
    return { ok: false, code: "REQUEST", message };
  }
  const rest = isAllMine ? "mine" : isAllNew ? "new" : undefined;
  return {
    ok: true,
    value: { mine: getPaths(options.mine), new: getPaths(options.new), rest },
  };
}

/** Shows a person what happens, before the installation starts. */
function printPlan(result: Result<Plan>, hasChoices: boolean) {
  if (result.ok && hasChanges(result.value)) {
    printNote(getPlanText(result.value));
  }
  if (!result.ok && result.code === "CONFLICT") {
    printNote(getConflictsText(result.data, hasChoices));
  }
}

/** The lines of a conflict. Another edit can move them to other numbers. */
function getLinesKey({ kind, parts }: Conflict) {
  return JSON.stringify([kind, parts.map((part) => [part.mine, part.new])]);
}

export function configure(command: Command) {
  addPlanOptions(command)
    .addOption(
      createSideOption(
        "mine",
        "keep your lines in the conflicts of this file, or of all files",
      ),
    )
    .addOption(
      createSideOption(
        "new",
        "take the new lines in the conflicts of this file, or of all files",
      ),
    )
    .addHelpText("after", help)
    .action((options: UpdateCommandOptions) => {
      const sides = getSides(options);
      // The answers of the person to the questions, by the path of the file.
      const answers = new Map<string, { side: "mine" | "new"; key: string }>();
      // The version that the first question was about.
      let version: string | undefined;
      // The person can edit a file while a question is open. Then they did not
      // see what they lose, and the command asks again.
      const getSide = (conflict: Conflict) => {
        const answer = answers.get(conflict.path);
        return answer?.key === getLinesKey(conflict) ? answer.side : undefined;
      };
      return runPlan({
        options,
        makePlan: async (params) => {
          if (!sides.ok) return sides;
          const { mine, new: next } = sides.value;
          const result = await planUpdate({
            ...params,
            ...sides.value,
            client: "cli",
            version,
            isRetry: version != null,
            getSide,
          });
          const isQuestion =
            !result.ok && result.code === "CONFLICT" && canAsk(options);
          if (!isQuestion && !options.json && !(result.ok && options.dryRun)) {
            printPlan(result, mine.length + next.length > 0);
          }
          return result;
        },
        ask: async (failure, signal) => {
          if (failure.code !== "CONFLICT") return false;
          const { conflicts, to } = failure.data;
          const { sides, rest } = await askSides(failure.data, signal);
          for (const conflict of conflicts) {
            const side = sides.get(conflict.path) ?? rest;
            if (!side) continue;
            answers.set(conflict.path, { side, key: getLinesKey(conflict) });
          }
          // A newer version can come out while a question is open.
          version = to;
          return true;
        },
        getText: getUpdateText,
      });
    });
}
