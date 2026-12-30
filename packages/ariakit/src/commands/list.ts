import type { Command } from "commander";
import { getListText } from "../list-text.ts";
import { getPageName } from "../names.ts";
import { findOptionalProject } from "../optional-project.ts";
import type { OptionalProject } from "../optional-project.ts";
import { cwdOption, jsonOption, runCommand } from "../output.ts";
import type { CwdOptions, JsonOptions } from "../output.ts";
import { getList } from "../requests.ts";

export function configure(command: Command) {
  command
    .argument(
      "[group]",
      "show only this group, such as dialog, and when to use each name",
    )
    .option(...cwdOption)
    .option(...jsonOption)
    .action((text: string | undefined, options: CwdOptions & JsonOptions) => {
      const group = text && getPageName(text);
      const { cwd, json } = options;
      let found: OptionalProject = {};
      return runCommand({
        json,
        isReadOnly: true,
        run: async (signal) => {
          const result = findOptionalProject(cwd);
          if (!result.ok) return result;
          found = result.value;
          const project = found.project?.path;
          return getList({ client: "cli", group, project, signal });
        },
        getText: (answer) => getListText({ answer, group, cwd, found }),
      });
    });
}
