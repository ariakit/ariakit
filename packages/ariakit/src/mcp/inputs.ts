import { isAbsolute, resolve } from "node:path";
import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getName, getPageName } from "../names.ts";
import {
  importPathSchema,
  projectPathSchema,
  stylesheetPathSchema,
} from "../protocol.ts";

const name = z
  .string()
  .transform(getName)
  .describe('A name from list, such as "dialog/side-sheet" or "ui/button".');

const absolutePath = z
  .string()
  // The texts repeat it, and an answer has a limit.
  .max(1000)
  .refine((path) => isAbsolute(path))
  .transform((path) => resolve(path));

const project = absolutePath.describe(
  "The absolute path of the folder with the package.json of the app.",
);

const versionProject = absolutePath
  .optional()
  .describe(
    "The absolute path of the folder with the ariakit.json, after the first add. With it, the answer has the Ariakit version and the imports of the project.",
  );

export const listInput = z.object({
  group: z
    .string()
    .max(1000)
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

export const guideInput = z.object({
  topic: z
    .string()
    .max(1000)
    .transform(getPageName)
    .describe('The name of the guide, such as "design".'),
});

/** Agents also send one text in place of a list with one text. */
function getListSchema<T extends z.ZodArray>(list: T) {
  return z.preprocess(
    (value) => (typeof value === "string" ? [value] : value),
    list,
  );
}

export const addInput = z.object({
  names: getListSchema(z.array(name).min(1)).describe(
    'Names from list, such as ["ui/button", "ui/dialog"].',
  ),
  project,
  css: stylesheetPathSchema
    .optional()
    .describe(
      'Needed for the first add, which keeps it in ariakit.json: the stylesheet of the app with Tailwind CSS, as a path from the project folder, such as "src/index.css". It gets our imports and our theme at its start.',
    ),
  folders: z
    .strictObject({
      components: projectPathSchema.optional(),
      styles: projectPathSchema.optional(),
    })
    .optional()
    .describe(
      'Needed for the first add, which keeps it in ariakit.json: the folder for the component files, as a path from the project folder, such as { "components": "src/components/ui" }. With "styles", the CSS files get their own folder.',
    ),
  useClient: z
    .boolean()
    .optional()
    .describe(
      'Needed for the first add, which keeps it in ariakit.json: true when an app with React Server Components uses the files, such as Next.js, also when the files are in a shared package, and false for any other app. The files that need it then start with "use client".',
    ),
  imports: z
    .strictObject({
      components: importPathSchema.optional(),
    })
    .optional()
    .describe(
      'Optional, for the first add, which keeps it in ariakit.json: how the component files import each other, such as { "components": "@/components/ui" } for @/components/ui/button. Without it, they use relative paths.',
    ),
  edited: z
    .enum(["keep", "split"])
    .optional()
    .describe(
      'Only for code that the user changed, and that a new component shares. "split" (default) moves the shared code to a file for both, and the changes of the user stay. "keep" leaves the changed code whole, so the project has the shared code twice.',
    ),
});

export const updateInput = z
  .object({
    project,
    apply: z
      .boolean()
      .default(false)
      .describe("true writes the plan. Without it, nothing changes."),
    version: z
      .string()
      .optional()
      .describe(
        'The version of the plan that the user saw. "apply" needs it. To get a plan, call update without "apply".',
      ),
    page: z.coerce
      .number()
      .int()
      .min(1)
      .default(1)
      .describe(
        "The part of the lines to bring in after an update, from 1. Only when the answer of the update says that there is a next one. It changes nothing.",
      ),
  })
  // So that no agent writes a plan that nobody saw.
  .refine(({ apply, version }) => !apply || version != null, {
    path: ["version"],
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

/**
 * Some agents send null or an empty text for an input that they do not use,
 * also inside of another one, such as `folders`.
 */
function removeEmpty(inputs: Record<string, unknown>): Record<string, unknown> {
  const isGiven = (value: unknown) =>
    typeof value === "string" ? value.trim() !== "" : value !== null;
  const text = JSON.stringify(inputs, (_, value) => {
    // JSON leaves out an undefined value, but not in a list.
    if (Array.isArray(value)) return value.filter(isGiven);
    return isGiven(value) ? value : undefined;
  });
  return JSON.parse(text);
}

/** Checks the inputs of a call. The text says how each wrong one must be. */
export function parseInput<T extends z.ZodObject>(
  schema: T,
  input: unknown,
): ParsedInput<z.output<T>> {
  const inputs = z.record(z.string(), z.unknown()).catch({}).parse(input);
  const record = removeEmpty(inputs);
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
