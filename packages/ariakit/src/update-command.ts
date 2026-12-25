import type { Command } from "commander";
import { printNote } from "./output.ts";
import type { Plan, Result } from "./protocol.ts";
import { addPlanOptions, runPlan } from "./run-plan.ts";
import type { PlanOptions } from "./run-plan.ts";
import {
  getConflictsText,
  getPlanText,
  getUpdateText,
  hasChanges,
} from "./update-text.ts";
import { planUpdate } from "./update.ts";

const help = `
Your edits stay. When an edit does not fit the new version, the command writes
nothing and shows the lines of both sides. Then choose one side for these lines:

  --mine button.tsx   keeps your lines
  --new button.tsx    takes the new lines

Both options can be there more than once. The name of the file is enough when
only one conflict has it. A longer path starts at the folder of the project.

It runs the formatter and the linter that your project has installed.`;

interface UpdateCommandOptions extends PlanOptions {
  mine?: string[];
  new?: string[];
}

function addValue(value: string, values: string[] = []) {
  return [...values, value];
}

/** Paths have a `/` in `ariakit.json` and in the plan, also on Windows. */
function getPaths(values: string[] = []) {
  if (process.platform !== "win32") return values;
  return values.map((value) => value.replaceAll("\\", "/"));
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

export function configure(command: Command) {
  addPlanOptions(command)
    .option(
      "--mine <file>",
      "keep your lines in the conflicts of this file",
      addValue,
    )
    .option(
      "--new <file>",
      "take the new lines in the conflicts of this file",
      addValue,
    )
    .addHelpText("after", help)
    .action((options: UpdateCommandOptions) => {
      const mine = getPaths(options.mine);
      const next = getPaths(options.new);
      const sides = [...mine, ...next];
      return runPlan({
        options,
        makePlan: async (params) => {
          const result = await planUpdate({
            ...params,
            client: "cli",
            mine,
            new: next,
          });
          if (!options.json && !(result.ok && options.dryRun)) {
            printPlan(result, sides.length > 0);
          }
          return result;
        },
        getText: (outcome) => getUpdateText({ ...outcome, sides }),
      });
    });
}
