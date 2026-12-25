import type { Failure } from "./api.ts";
import { exit } from "./exit.ts";
import { getNextStep } from "./next-steps.ts";
import type { Code, Result } from "./protocol.ts";
import { getStopSignal } from "./stop-signal.ts";
import { formatJson, hasPerson, removeControls } from "./terminal.ts";
import type { JsonReplacer } from "./terminal.ts";
import { waitForSignIn } from "./wait-for-sign-in.ts";
import type { SignInFailure } from "./wait-for-sign-in.ts";

/** The arguments of `command.option`. Each command has this option. */
export const jsonOption = ["--json", "print the result as JSON"] as const;

export interface JsonOptions {
  json?: boolean;
}

/** The arguments of `command.option`, for each command that reads a project. */
export const cwdOption = [
  "--cwd <folder>",
  "the project is in this folder, and not in the current one",
] as const;

export interface CwdOptions {
  cwd?: string;
}

/** With these, a person must act first. With all others, something is wrong. */
const personCodes: Code[] = [
  "UPGRADE",
  "SIGN_IN",
  "PLUS",
  "CSS",
  "PACKAGES",
  "NEEDS_UPDATE",
  "CONFLICT",
];

function getExitCode(result: Result<unknown>) {
  if (result.ok) return 0;
  return personCodes.includes(result.code) ? 2 : 1;
}

function getSignInText({ message, data }: SignInFailure) {
  return `${message}
Open this page and allow the code ${data.userCode}:

  ${data.url}
`;
}

function getFailureText(failure: Failure) {
  const text =
    failure.code === "SIGN_IN"
      ? getSignInText(failure)
      : `error: ${failure.message}`;
  return `${text}\n${getNextStep(failure)}`;
}

/** Prints the result of a command. A text can come from the server. */
function printOutput(text: string) {
  console.log(removeControls(text));
}

/** Prints what is not the result, such as an error or a note. */
export function printNote(text: string) {
  console.error(removeControls(text));
}

export interface PrintResultParams<T> extends JsonOptions {
  result: Result<T>;
  /** The text of a good result. */
  getText: (value: T) => string;
  /** For `JSON.stringify`, when a result does not print all that it has. */
  replacer?: JsonReplacer;
}

function printResult<T>({
  result,
  getText,
  replacer,
  json,
}: PrintResultParams<T>) {
  if (json) {
    console.log(formatJson(result, replacer));
    return;
  }
  if (result.ok) {
    printOutput(getText(result.value));
  } else {
    printNote(getFailureText(result));
  }
  if (result.notice) {
    printNote(result.notice);
  }
}

export interface RunCommandParams<T> extends Omit<
  PrintResultParams<T>,
  "result"
> {
  /** Must stop when the signal aborts, because Ctrl+C does nothing else. */
  run: (signal: AbortSignal) => Promise<Result<T>>;
  /** What the program says after Ctrl+C. */
  stopText?: string;
}

/**
 * Runs a command, prints its result, and ends the program. Each command can
 * start the sign-in. With a person at the terminal, it then waits and runs
 * again.
 */
export async function runCommand<T>({
  run,
  stopText = "Stopped.",
  ...options
}: RunCommandParams<T>) {
  const signal = getStopSignal(stopText);
  let result = await run(signal);
  if (!result.ok && result.code === "SIGN_IN" && hasPerson()) {
    printNote(`${getSignInText(result)}
Waiting for you. Press Ctrl+C to stop.`);
    const signIn = await waitForSignIn("cli", result, signal);
    result = signIn.ok ? await run(signal) : signIn;
  }
  if (!result.ok && result.code !== "WRITE") {
    // The check of a code goes on after Ctrl+C, so its error can come late. A
    // `WRITE` can name files that could not go back, so it is always printed.
    signal.throwIfAborted();
  }
  printResult({ result, ...options });
  await exit(getExitCode(result));
}
