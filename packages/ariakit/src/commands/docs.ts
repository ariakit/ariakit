import type { Command } from "commander";
import { getDocsText, getDocsValue } from "../docs-text.ts";
import { getName } from "../names.ts";
import { findOptionalProject } from "../optional-project.ts";
import { cwdOption, jsonOption, runCommand } from "../output.ts";
import type { CwdOptions, JsonOptions } from "../output.ts";
import { getDocs } from "../requests.ts";

export function configure(command: Command) {
  command
    .argument("<name>", "such as dialog, dialog/side-sheet, or ui/dialog")
    .option(...cwdOption)
    .option(...jsonOption)
    .action((text: string, { cwd, json }: CwdOptions & JsonOptions) => {
      // The JSON has less than the text needs.
      let docsText = "";
      return runCommand({
        json,
        isReadOnly: true,
        run: async (signal) => {
          const found = findOptionalProject(cwd);
          if (!found.ok) return found;
          const { project } = found.value;
          const answer = await getDocs({
            client: "cli",
            name: getName(text),
            project: project?.path,
            hasSource: true,
            signal,
          });
          if (!answer.ok) return answer;
          const value = getDocsValue(answer.value, project);
          docsText = getDocsText({
            value,
            manifest: answer.value.manifest,
            cwd,
            found: found.value,
          });
          return { ...answer, value };
        },
        getText: () => docsText,
      });
    });
}
