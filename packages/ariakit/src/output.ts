import type { Failure } from "./api.ts";
import type { Code, Result } from "./protocol.ts";
import { formatJson, hasPerson, removeControls } from "./terminal.ts";
import { waitForSignIn } from "./wait-for-sign-in.ts";
import type { SignInFailure } from "./wait-for-sign-in.ts";

/** The arguments of `command.option`. Each command has this option. */
export const jsonOption = ["--json", "print the result as JSON"] as const;

export interface JsonOptions {
  json?: boolean;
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
  if (failure.code === "SIGN_IN") {
    return `${getSignInText(failure)}
Then run the command again.`;
  }
  const text = `error: ${failure.message}`;
  if (failure.code === "UPGRADE") {
    return `${text}\nRun this command: ${failure.data.command}`;
  }
  return text;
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
}

/** Prints the result of a command, and sets the exit code. */
export function printResult<T>({
  result,
  getText,
  json,
}: PrintResultParams<T>) {
  process.exitCode = getExitCode(result);
  if (json) {
    console.log(formatJson(result));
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

export interface RunCommandParams<T> extends JsonOptions {
  run: () => Promise<Result<T>>;
  getText: (value: T) => string;
}

/**
 * Runs a command and prints its result. Each command can start the sign-in.
 * With a person at the terminal, it then waits and runs again.
 */
export async function runCommand<T>({
  run,
  getText,
  json,
}: RunCommandParams<T>) {
  const result = await run();
  if (result.ok || result.code !== "SIGN_IN" || !hasPerson()) {
    return printResult({ result, getText, json });
  }
  printNote(`${getSignInText(result)}
Waiting for you. Press Ctrl+C to stop.`);
  const signIn = await waitForSignIn("cli", result);
  if (!signIn.ok) return printResult({ result: signIn, getText, json });
  return printResult({ result: await run(), getText, json });
}
