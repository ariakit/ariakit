// Runs a command of CI, and hides the lines of its output that are code of a
// Plus example. Everybody can read the logs of CI, and many tools print the
// code around an error.
import { spawn } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";
import { PLUS_DIR } from "./plus-git.ts";

/** Shorter lines, such as `return (`, say nothing. */
const MIN_LENGTH = 12;

/** How long the last output can take after the end of the command. */
const OUTPUT_TIMEOUT = 5_000;

const HIDDEN = "[a line of a Plus example]";

/** Folders with the code that a Plus example can share lines with. */
const publicPattern =
  "{app/src/!(plus)/**,packages/ariakit-ui/src/**}/*.{css,ts,tsx,md,mdx}";

/** Without the spaces, and without the quote that a difference can add. */
function normalize(line: string) {
  return line.replace(/^\s*["'`]/, "").replace(/\s+/g, "");
}

function readLines(root: string, pattern: string) {
  return globSync(pattern, { cwd: root }).flatMap((file) =>
    readFileSync(join(root, file), "utf8").split("\n").map(normalize),
  );
}

/**
 * A version for the CLI has the code with other imports, and maybe with other
 * line breaks. Its test prints the errors of compilers.
 */
function readVersionLines(root: string) {
  const pattern = "app/.cli-version/plus/**/*.json";
  return globSync(pattern, { cwd: root }).flatMap((file) => {
    const texts: Record<string, string> = JSON.parse(
      readFileSync(join(root, file), "utf8"),
    );
    return Object.values(texts).flatMap((text) =>
      text.split("\n").map(normalize),
    );
  });
}

/** Returns the lines that only the private files have, in order. */
function getPrivateLines(root: string) {
  const lines = new Set([
    ...readLines(root, `${PLUS_DIR}/**/*.*`),
    ...readVersionLines(root),
  ]);
  if (!lines.size) return [];
  for (const line of readLines(root, publicPattern)) {
    lines.delete(line);
  }
  return Array.from(lines)
    .filter((line) => line.length >= MIN_LENGTH)
    .sort();
}

/** Returns the first of the sorted lines that does not come before the text. */
function findNext(lines: string[], text: string) {
  let start = 0;
  let end = lines.length;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if ((lines[middle] ?? "") < text) {
      start = middle + 1;
    } else {
      end = middle;
    }
  }
  return lines[start];
}

/** Returns a function that hides private code in a line of a log. */
export function createLogFilter(root: string) {
  const lines = getPrivateLines(root);
  const isPrivate = (text: string) => {
    const code = normalize(
      stripVTControlCharacters(text)
        // Tools put the number of the line before the code, and a sign before
        // the one with the error: `> 12 | code`. A difference has `+` or `-`,
        // and can have the lines in quotes.
        .replace(/^[\s>❯×╭│┃|+-]*\d*\s*[│┃|]?/, "")
        .replace(/["'`],?\s*$/, "")
        // Some cut long lines off.
        .replace(/(?:…|\.{3})\s*$/, ""),
    );
    if (code.length < MIN_LENGTH) return false;
    return !!findNext(lines, code)?.startsWith(code);
  };
  return (line: string) => {
    if (!lines.length) return line;
    // GitHub shows an annotation from one line, with "%0A" between its lines.
    return line
      .split("%0A")
      .map((part) => (isPrivate(part.replaceAll("%25", "%")) ? HIDDEN : part))
      .join("%0A");
  };
}

/** Runs the command, and returns its exit code. */
export async function runWithLogFilter(root: string, command: string[]) {
  const [file, ...args] = command;
  if (!file) throw new Error("Name a command after --");
  const filter = createLogFilter(root);
  const child = spawn(file, args, { stdio: ["inherit", "pipe", "pipe"] });
  const outputs = [
    { input: child.stdout, output: process.stdout },
    { input: child.stderr, output: process.stderr },
  ].map(({ input, output }) => ({
    input,
    output,
    lines: createInterface({ input, crlfDelay: Infinity }),
  }));
  const stop = (signal: NodeJS.Signals) => child.kill(signal);
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  const exitCode = new Promise<number>((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", (code) => {
      // A server that the command left behind keeps its output open.
      setTimeout(() => {
        for (const { input, lines } of outputs) {
          lines.close();
          input.destroy();
        }
      }, OUTPUT_TIMEOUT).unref();
      // A signal has no code.
      resolve(code ?? 1);
    });
  });
  const written = Promise.all(
    outputs.map(async ({ lines, output }) => {
      for await (const line of lines) {
        output.write(`${filter(line)}\n`);
      }
    }),
  );
  const code = await exitCode;
  await written;
  process.off("SIGTERM", stop);
  process.off("SIGINT", stop);
  return code;
}
