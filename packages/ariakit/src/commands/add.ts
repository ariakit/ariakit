import { InvalidArgumentError } from "commander";
import type { Command } from "commander";
import { getAddText } from "../add-text.ts";
import { getName } from "../names.ts";
import { getCommand } from "../next-steps.ts";
import { planAdd } from "../plan-add.ts";
import { importKinds, kinds } from "../protocol.ts";
import type { Folders, ImportPaths } from "../protocol.ts";
import { addPlanOptions, runPlan } from "../run-plan.ts";
import type { PlanOptions } from "../run-plan.ts";

interface AddCommandOptions extends PlanOptions {
  css?: string;
  folder?: Partial<Folders>;
  import?: ImportPaths;
  useClient?: boolean;
}

/** Reads values such as `components=src/ui`, and adds each to the others. */
function getPathParser<K extends string>(kinds: readonly K[]) {
  return (value: string, paths: Partial<Record<K, string>> = {}) => {
    const [name, ...rest] = value.split("=");
    const kind = kinds.find((kind) => kind === name);
    const path = rest.join("=");
    if (!kind || !path) {
      throw new InvalidArgumentError(
        `Write it as <kind>=<path>. The kinds are ${kinds.join(", ")}.`,
      );
    }
    return { ...paths, [kind]: path };
  };
}

export function configure(command: Command) {
  command
    .argument(
      "<names...>",
      "such as dialog for an example, or ui/dialog for a UI component",
    )
    .option("--css <file>", "the stylesheet of the app with Tailwind CSS")
    .option(
      "--folder <kind=path>",
      `where our files go. The kinds are ${kinds.join(", ")}`,
      getPathParser(kinds),
    )
    .option(
      "--import <kind=path>",
      `how your code imports our files. The kinds are ${importKinds.join(", ")}`,
      getPathParser(importKinds),
    )
    .option("--use-client", 'start the files that need it with "use client"')
    .option("--no-use-client", 'write no "use client"');
  addPlanOptions(command)
    .addHelpText(
      "after",
      `
Examples:
  ${getCommand("add", "dialog")}
  ${getCommand("add", "ui/dialog", "ui/button")}
  ${getCommand("add", "dialog", "--folder", "components=src/ui", "--css", "src/app.css")}
  ${getCommand("add", "dialog", "--folder", "components=src/ui", "--import", "components=@/ui")}

--css, --folder, --import, and --use-client are only for the first add, and
ariakit.json keeps them. The paths of --css and --folder start at the folder of
the project. With --import components=@/ui, our files import each other with
paths such as @/ui/button. Without it, they use relative paths. Put a path with
~ in quotes.

A Next.js app needs "use client", and also a package that shares components with
one. Without --use-client or --no-use-client, add looks for next in the
package.json of the project and of the other packages in its monorepo.

It runs the formatter and the linter that your project has installed.`,
    )
    .action((args: string[], options: AddCommandOptions) => {
      const names = args.map(getName);
      const { css, folder: folders, import: imports, useClient } = options;
      return runPlan({
        options,
        makePlan: (params) =>
          planAdd({
            client: "cli",
            names,
            css,
            folders,
            imports,
            useClient,
            ...params,
          }),
        getText: (outcome) => getAddText({ ...outcome, cwd: options.cwd }),
      });
    });
}
