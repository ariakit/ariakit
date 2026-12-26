import { join, posix } from "node:path";
import type { z } from "zod";
import { readTextFile } from "./files.ts";
import { JsonError, parseJson } from "./json.ts";
import type { JsonDocument } from "./json.ts";
import { getCommand } from "./next-steps.ts";
import type { Folders, ProjectConfig, Result } from "./protocol.ts";
import { projectConfigSchema } from "./protocol.ts";

export const CONFIG_FILE = "ariakit.json";

/** One way to write a folder: `./src/ui/` becomes `src/ui`. */
export function normalizeFolder(path: string) {
  return posix.normalize(path).replace(/(?<=.)\/$/, "");
}

/** True when the components and the helpers are in one folder. */
export function hasEqualFolders({
  components,
  utils,
}: Pick<Folders, "components" | "utils">) {
  // Some file systems ignore the case.
  const [first, second] = [components, utils].map((path) =>
    normalizeFolder(path).toLowerCase(),
  );
  return first === second;
}

function getConfigFailure(line: number, problem: string) {
  const message = `${CONFIG_FILE} is broken. Line ${line}: ${problem}.`;
  return { ok: false, code: "CONFIG", message } as const;
}

/** Says how to solve the conflict, so that no file of ours stays old. */
function getConflictFailure(line: number) {
  const message = `${CONFIG_FILE} has a Git conflict in line ${line}. Keep the "files" and the "pinned" of both sides. If the "version" is different too, keep the older one, and then run update.`;
  return { ok: false, code: "CONFIG", message } as const;
}

function getValue(value: unknown, path: readonly PropertyKey[]) {
  let result = value;
  for (const key of path) {
    if (typeof result !== "object") return;
    if (!result) return;
    if (!Object.hasOwn(result, key)) return;
    result = Reflect.get(result, key);
  }
  return result;
}

function getIssueFailure(issue: z.core.$ZodIssue, document: JsonDocument) {
  const { path } = issue;
  if (issue.code === "unrecognized_keys") {
    const [key = ""] = issue.keys;
    const line = document.getLine([...path, key]);
    return getConfigFailure(line, `nobody knows "${key}"`);
  }
  const line = document.getLine(path);
  const name = path.join(".") || "The file";
  if (getValue(document.value, path) === undefined) {
    return getConfigFailure(line, `"${name}" is missing`);
  }
  return getConfigFailure(line, `"${name}" is wrong. ${issue.message}`);
}

function isNewerFormat(value: unknown) {
  const format = getValue(value, ["format"]);
  return typeof format === "number" && format > 1;
}

/**
 * Parses the text of `ariakit.json`. The value is null when the project does
 * not have the file.
 */
export function parseConfig(text: string | null): Result<ProjectConfig | null> {
  if (text == null) return { ok: true, value: null };
  let document: JsonDocument;
  try {
    document = parseJson(text);
  } catch (error) {
    if (!(error instanceof JsonError)) throw error;
    if (error.isConflict) return getConflictFailure(error.line);
    return getConfigFailure(error.line, error.message);
  }
  if (isNewerFormat(document.value)) {
    const message = `A newer version of ariakit wrote ${CONFIG_FILE}.`;
    const data = { command: getCommand() };
    return { ok: false, code: "UPGRADE", message, data };
  }
  const config = projectConfigSchema.safeParse(document.value);
  if (!config.success) {
    const [issue] = config.error.issues;
    if (!issue) throw config.error;
    return getIssueFailure(issue, document);
  }
  if (hasEqualFolders(config.data.folders)) {
    const line = document.getLine(["folders", "utils"]);
    return getConfigFailure(line, "components and utils need two folders");
  }
  return { ok: true, value: config.data };
}

/** Does the same with the file of a project. */
export function readConfig(project: string) {
  return parseConfig(readTextFile(join(project, CONFIG_FILE)));
}

/** The text of `ariakit.json`. */
export function formatConfig({
  mine = [],
  pinned = {},
  ...config
}: ProjectConfig) {
  const value: ProjectConfig = { ...config, files: [...config.files].sort() };
  if (mine.length) {
    value.mine = [...mine].sort();
  }
  const pins = Object.entries(pinned).sort(([a], [b]) => (a < b ? -1 : 1));
  if (pins.length) {
    value.pinned = Object.fromEntries(pins);
  }
  return `${JSON.stringify(value, null, 2)}\n`;
}
