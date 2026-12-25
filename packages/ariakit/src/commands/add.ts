import { InvalidArgumentError } from "commander";
import type { Command } from "commander";
import { getAddText } from "../add-text.ts";
import { getName } from "../names.ts";
import { getCommand } from "../next-steps.ts";
import { planAdd } from "../plan-add.ts";
import { kinds } from "../protocol.ts";
import type { Folders } from "../protocol.ts";
import { addPlanOptions, runPlan } from "../run-plan.ts";
import type { PlanOptions } from "../run-plan.ts";

interface AddCommandOptions extends PlanOptions {
  css?: string;
  folder?: Partial<Folders>;
}

/** Reads `components=src/ui`, and adds it to the ones before it. */
function parseFolder(value: string, folders: Partial<Folders> = {}) {
  const [name, ...rest] = value.split("=");
  const kind = kinds.find((kind) => kind === name);
  const path = rest.join("=");
  if (!kind || !path) {
    throw new InvalidArgumentError(
      `Write it as <kind>=<path>. The kinds are ${kinds.join(", ")}.`,
    );
  }
  return { ...folders, [kind]: path };
}

export function configure(command: Command) {
  command
    .argument(
      "<names...>",
      "such as dialog for an example, or ui/dialog for a component",
    )
    .option("--css <file>", "the stylesheet that imports Tailwind CSS")
    .option(
      "--folder <kind=path>",
      `where our files go. The kinds are ${kinds.join(", ")}`,
      parseFolder,
    );
  addPlanOptions(command)
    .addHelpText(
      "after",
      `
Examples:
  ${getCommand("add", "dialog")}
  ${getCommand("add", "ui/dialog", "ui/button")}
  ${getCommand("add", "dialog", "--folder", "components=src/ui", "--css", "src/app.css")}

--css and --folder are only for the first add, and ariakit.json keeps them.
Their paths start at the folder of the project.`,
    )
    .action((args: string[], options: AddCommandOptions) => {
      const names = args.map(getName);
      const { css, folder: folders } = options;
      return runPlan({
        options,
        makePlan: (params) =>
          planAdd({ client: "cli", names, css, folders, ...params }),
        getText: getAddText,
      });
    });
}
