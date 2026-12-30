import { setTimeout as wait } from "node:timers/promises";

/**
 * Ends the program when all output is written, because a pipe can be slow.
 * Without this call, Ctrl+C in the last moment still changes the exit code.
 */
export async function exit(code: number) {
  for (const stream of [process.stdout, process.stderr]) {
    await new Promise<void>((resolve) => stream.write("", () => resolve()));
  }
  if (process.platform === "win32") {
    // Node.js 24 can crash there when it ends directly after a request.
    // https://github.com/nodejs/node/issues/56645
    await wait(100);
  }
  process.exit(code);
}
