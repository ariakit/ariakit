import { isAbsolute, resolve } from "node:path";
import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getName, getPageName } from "../names.ts";

const name = z
  .string()
  .transform(getName)
  .describe('A name from list, such as "dialog/side-sheet" or "ui/button".');

const versionProject = z
  .string()
  // The texts repeat it, and an answer has a limit.
  .max(1000)
  .refine((path) => isAbsolute(path))
  .transform((path) => resolve(path))
  .optional()
  .describe(
    "The absolute path of the folder with the package.json of the app. With it, the answer fits the Ariakit version of the project.",
  );

export const listInput = z.object({
  group: z
    .string()
    .transform(getPageName)
    .optional()
    .describe('The first part of a name, such as "dialog", "tabs", or "ui".'),
  project: versionProject,
});

export const readInput = z.object({
  name,
  part: z
    .enum(["docs", "source"])
    .default("docs")
    .describe('"docs" (default) or "source".'),
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1)
    .describe(
      "The part of a long text, from 1. The answer says when there is a next one.",
    ),
  project: versionProject,
});

/**
 * The schema for the list of tools. It lets all values through, because the
 * library answers a wrong one with the words of Zod. `parseInput` checks them.
 */
export function getToolSchema(
  schema: z.ZodObject,
): StandardSchemaWithJSON<unknown, unknown> {
  const { version, vendor, jsonSchema } = schema["~standard"];
  return {
    "~standard": {
      version,
      vendor,
      jsonSchema,
      validate: (value) => ({ value }),
    },
  };
}

type ParsedInput<T> = { ok: true; value: T } | { ok: false; text: string };

/** Checks the inputs of a call. The text says how each wrong one must be. */
export function parseInput<T extends z.ZodObject>(
  schema: T,
  input: unknown,
): ParsedInput<z.output<T>> {
  const inputs = z.record(z.string(), z.unknown()).catch({}).parse(input);
  // Some agents send null for an input that they do not use.
  const record = Object.fromEntries(
    Object.entries(inputs).filter(([, value]) => value !== null),
  );
  const { success, data, error } = schema.safeParse(record);
  if (success) return { ok: true, value: data };
  const keys = new Set(error.issues.map(({ path }) => String(path[0])));
  const lines = [...keys].map((key) => {
    const problem = Object.hasOwn(record, key) ? "is wrong" : "is missing";
    const description = schema.shape[key]?.description ?? "";
    return `The input "${key}" ${problem}. ${description}`;
  });
  return { ok: false, text: lines.join("\n") };
}
