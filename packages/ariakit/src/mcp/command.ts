import type { Command } from "commander";
import { getOrigin } from "../api.ts";
import { changeProject } from "../change-project.ts";
import { planAdd } from "../plan-add.ts";
import { readProject } from "../project.ts";
import { getDocs, getGuide, getList } from "../requests.ts";
import { planUpdate } from "../update.ts";
import { installUrl } from "../version.ts";
import { serveEditor } from "./start.ts";
import { getTerminalText } from "./texts.ts";

export function configure(command: Command) {
  command.addHelpText("after", `\n${getTerminalText(installUrl)}`);
  command.action(() => {
    const siteUrl = getOrigin();
    if (process.stdin.isTTY) {
      console.error(getTerminalText(siteUrl));
    }
    serveEditor({
      getList,
      getDocs,
      getGuide,
      readProject,
      planAdd,
      planUpdate,
      changeProject,
      siteUrl,
    });
  });
}
