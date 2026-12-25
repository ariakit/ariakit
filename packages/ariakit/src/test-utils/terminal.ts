import { spawn } from "node:child_process";
import { getProgram } from "./program.ts";

/** Quotes one word for the shell. */
function quote(word: string) {
  return `'${word.replaceAll("'", `'\\''`)}'`;
}

/**
 * Runs the built program in a real terminal, as a person does. Only on Linux,
 * because the program `script` has other options on macOS. An agent or CI can
 * run the tests, so the program gets only a few variables of the environment.
 */
export async function startInTerminal(
  args: string[],
  env: Record<string, string> = {},
) {
  const { PATH, ARIAKIT_URL, XDG_CONFIG_HOME } = process.env;
  const command = [process.execPath, await getProgram(), ...args].map(quote);
  const child = spawn(
    "script",
    ["--quiet", "--return", "--command", command.join(" "), "/dev/null"],
    {
      stdio: ["pipe", "pipe", "inherit"],
      env: { PATH, ARIAKIT_URL, XDG_CONFIG_HOME, SHELL: "/bin/sh", ...env },
    },
  );
  let output = "";
  child.stdout.setEncoding("utf8").on("data", (text: string) => {
    output += text.replaceAll("\r\n", "\n");
  });
  const exitCode = new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  return {
    exitCode,
    /** What the terminal shows until now. */
    getOutput: () => output,
    pressCtrlC() {
      child.stdin.write("\x03");
    },
    async [Symbol.asyncDispose]() {
      // Otherwise, `script` waits for a program that does not stop.
      child.kill("SIGKILL");
      await exitCode;
    },
  };
}
