// Formats or fixes texts with a package of the project. Each start of such a
// package is slow, so this process stays and gets one text after the other. It
// is a process of its own because the package and its plugins can do anything,
// such as never end. `format.ts` starts it.
import { createRequire } from "node:module";
import { loadEslint } from "./worker-eslint.ts";
import { loadOxlint } from "./worker-oxlint.ts";
import { loadPrettier } from "./worker-prettier.ts";

export interface FormatRequest {
  /** The answer has the same one. */
  id: number;
  /** Absolute. */
  path: string;
  text: string;
  /**
   * Also use the rules of ESLint that need types. They work only for a file
   * that is on the disk.
   */
  hasTypes?: boolean;
}

export interface FormatAnswer {
  id: number;
  /** Undefined when the package cannot read the text. */
  text?: string;
}

/** Returns nothing when the package cannot read the text. */
export type FormatRequestText = (
  request: FormatRequest,
) => Promise<string | undefined>;

const loaders = {
  eslint: loadEslint,
  oxlint: loadOxlint,
  prettier: loadPrettier,
};

export type WorkerName = keyof typeof loaders;

const [, , name = "", packagePath = ""] = process.argv;
const load = Object.entries(loaders).find(([key]) => key === name)?.[1];
let format: FormatRequestText | undefined;

process.on("message", async (request: FormatRequest) => {
  const answer: FormatAnswer = { id: request.id };
  try {
    // A broken package fails for each text.
    format ??= await load?.(packagePath, createRequire(import.meta.url));
    answer.text = await format?.(request);
  } catch {
    // Such as a text that it cannot read.
  }
  process.send?.(answer);
});

// The program ended, and nobody waits for the rest.
process.on("disconnect", () => process.exit());
