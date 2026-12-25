import { chmodSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { writeFile } from "./files.ts";
import type { Machine, RunningCommand } from "./machine.ts";
import { waitUntil } from "./wait.ts";

/**
 * Makes a `pnpm` that waits before or after it installs packages, so that a
 * test can do something at this moment.
 */
export function createWaitingPnpm(
  path: string,
  moment: "before" | "after",
  { env }: Machine,
) {
  // The first file is there while it waits, so it also ends when the test
  // deletes the folder. The second one is for a command that installs twice.
  const signalPath = join(path, "waits");
  const wait = `if [ ! -e "${path}/waited" ]; then
  touch "${signalPath}" "${path}/waited"
  while [ -e "${signalPath}" ]; do sleep 0.1; done
fi`;
  writeFile(
    path,
    "pnpm",
    `#!/bin/sh
PATH="${env.PATH}"
case " $* " in
  *" add "* | *" install "*) ;;
  *) exec pnpm "$@" ;;
esac
${moment === "before" ? wait : ""}
pnpm "$@" || exit
${moment === "after" ? wait : ""}
`,
  );
  chmodSync(join(path, "pnpm"), 0o755);
  return {
    env: { ...env, PATH: `${path}:${env.PATH}` },
    async waitForInstall(command: RunningCommand) {
      await waitUntil(
        "pnpm",
        () => existsSync(signalPath) || !command.isRunning(),
      );
      if (command.isRunning()) return;
      throw new Error(`The command ended early\n${command.getOutput()}`);
    },
    release: () => rmSync(signalPath),
  };
}
