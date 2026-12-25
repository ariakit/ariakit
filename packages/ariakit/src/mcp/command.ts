import type { Command } from "commander";
import { getOrigin } from "../api.ts";
import { readConfig } from "../config.ts";
import { getDocs, getList } from "../requests.ts";
import { installUrl } from "../version.ts";
import { startServer } from "./start.ts";
import { getTerminalText } from "./texts.ts";

export function configure(command: Command) {
  command.addHelpText("after", `\n${getTerminalText(installUrl)}`);
  command.action(() => {
    const siteUrl = getOrigin();
    if (process.stdin.isTTY) {
      console.error(getTerminalText(siteUrl));
    }
    startServer({ getList, getDocs, readConfig, siteUrl });
  });
}
