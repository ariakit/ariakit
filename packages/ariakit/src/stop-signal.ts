import { constants } from "node:os";

/** A signal ended the program, such as the one of Ctrl+C. */
export class StopError extends Error {
  exitCode: number;

  constructor(name: NodeJS.Signals, message: string) {
    super(message);
    // A shell counts in the same way when a signal ends a program.
    this.exitCode = 128 + constants.signals[name];
  }
}

/**
 * From now on, Ctrl+C does not end the process, but it aborts this signal. So a
 * command can put all files back and remove its locks first. A command that is
 * done already does not look at the signal any more, and ends as usual.
 *
 * A second signal does nothing, because npm sends each one again to the program
 * of `npx`. The end always comes soon, so nobody needs a way to force it.
 *
 * For the same reason, nothing happens when the reader of the output is gone,
 * such as `head`.
 */
export function getStopSignal(message: string) {
  const controller = new AbortController();
  for (const name of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(name, () => controller.abort(new StopError(name, message)));
  }
  for (const stream of [process.stdout, process.stderr]) {
    stream.on("error", () => {});
  }
  return controller.signal;
}
