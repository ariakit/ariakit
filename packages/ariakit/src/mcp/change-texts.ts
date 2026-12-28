import { getCommand } from "../next-steps.ts";
import type { AddOptions, Conflict, Plan } from "../protocol.ts";
import { getPath } from "../update-files.ts";
import {
  addNotice,
  count,
  getCall,
  getLimitedText,
  GUIDE_HINT,
  joinBlocks,
} from "./answer.ts";
import { getByteLength, MAX_ANSWER_BYTES, splitText } from "./pages.ts";

export const ADD_DESCRIPTION =
  'Add Ariakit UI components to a React project. It creates the component files with everything that they need, and one import in the stylesheet. The first add in a project needs "folders", "css", and "useClient", and ariakit.json keeps them. For the name of an example, it adds the components that the example uses, and not the example. It never replaces a file. It runs the formatter and the linter that the project has installed. It does not install npm packages: the answer has their names and versions.';

export const UPDATE_DESCRIPTION =
  "Update the Ariakit UI components of a React project to the newest version, and keep the edits of the user. It changes only the Ariakit files: when a name moves to another file, the answer says it, and you change the imports in your other files. It runs the formatter that the project has installed. Call it when the user wants the newest version, or after they said yes to an update, such as for a component that only the newest version has. You do not need the number of a version. Without apply, it changes nothing and returns the plan. Show the plan to the user, and then call it again with apply: true. When the user and Ariakit changed the same lines, the files keep the lines of the user, and the answer has the new lines, which you then bring into the code.";

function getPathList(title: string, paths: string[]) {
  if (!paths.length) return;
  return [title, ...paths].join("\n");
}

/** What a person must know about a plan. Each message has its path. */
function getNotes(notes: Plan["notes"]) {
  return notes.map(({ message }) => message).join("\n");
}

function getWrittenFiles({ write }: Plan) {
  const created = write.filter(({ before }) => before == null);
  const changed = write.filter(({ before }) => before != null);
  return joinBlocks(
    getPathList(
      "New files:",
      created.map(({ path }) => path),
    ),
    getPathList(
      "Changed files:",
      changed.map(({ path }) => path),
    ),
  );
}

function getPackagesText({ needs }: Plan) {
  const packages = Object.entries(needs).map(
    ([name, range]) => `${name}@${range}`,
  );
  if (!packages.length) return;
  return `The files need these npm packages: ${packages.join(", ")}`;
}

// -----------------------------------------------------------------------------
// add
// -----------------------------------------------------------------------------

function isExample({ name }: Plan["items"][number]) {
  return !name.startsWith("ui/");
}

/** The code of an example, because `add` does not write it. */
function getExampleText({ items, project }: Plan) {
  const [first, ...rest] = items.filter(isExample).map(({ name }) => name);
  if (!first) return;
  const call = getCall("read", { name: first, part: "source", project });
  const text = `The example is only to read: ${call}`;
  // One call for each name does not fit into an answer with many names.
  return rest.length ? `${text}\nThe other examples: ${rest.join(", ")}` : text;
}

/** What a person runs in the terminal in place of this tool. */
export function getAddCommand({
  names,
  project,
  css,
  folders = {},
  imports = {},
  useClient,
}: Omit<AddOptions, "client" | "signal">) {
  return getCommand(
    "add",
    ...names,
    "--cwd",
    project,
    ...(css ? ["--css", css] : []),
    ...Object.entries(folders).flatMap(([kind, path]) => [
      "--folder",
      `${kind}=${path}`,
    ]),
    ...Object.entries(imports).flatMap(([kind, path]) => [
      "--import",
      `${kind}=${path}`,
    ]),
    ...(useClient == null
      ? []
      : [useClient ? "--use-client" : "--no-use-client"]),
  );
}

export function getAddText(plan: Plan, notice?: string) {
  const { project, from, to, items, css, write, kept } = plan;
  const names = new Intl.ListFormat("en").format(
    items.map((item) =>
      isExample(item) ? `the UI components of ${item.name}` : item.name,
    ),
  );
  if (!write.length) {
    const text = joinBlocks(
      `Nothing to add. ${project} has ${names} already (Ariakit ${to}).`,
      getNotes(plan.notes),
      getPackagesText(plan),
      getExampleText(plan),
      GUIDE_HINT,
    );
    return addNotice(text, notice);
  }
  return getLimitedText({
    header: `Added ${names} to ${project} (Ariakit ${to}).`,
    body: joinBlocks(
      getNotes(plan.notes),
      getWrittenFiles(plan),
      getPathList("Files that were there, and did not change:", kept),
    ),
    cut: "There are more files than one answer can have.",
    footer: joinBlocks(
      getPackagesText(plan),
      from == null
        ? `For another brand color, set --color-brand in ${css}.`
        : undefined,
      getExampleText(plan),
      GUIDE_HINT,
    ),
    notice,
  });
}

// -----------------------------------------------------------------------------
// update
// -----------------------------------------------------------------------------

/**
 * The most bytes of the lines to merge in one answer. The rest of the answer
 * has what the update did.
 */
const MAX_MERGE_BYTES = MAX_ANSWER_BYTES * 0.6;

interface GetUpdateCommandParams {
  project: string;
  isDryRun?: boolean;
}

/** What a person runs in the terminal in place of this tool. */
export function getUpdateCommand({
  project,
  isDryRun,
}: GetUpdateCommandParams) {
  return getCommand(
    "update",
    "--cwd",
    project,
    ...(isDryRun ? ["--dry-run"] : []),
  );
}

/** What a person must know about the command in place of this tool. */
export function getUpdateCommandHint(isDryRun: boolean) {
  const first = isDryRun
    ? "The same command without --dry-run writes the update."
    : "This command takes the newest version of Ariakit.";
  return `${first} It also changes imports in the other files, and installs the packages.`;
}

function indent(text: string) {
  return text.trimEnd().replace(/^/gm, "  ");
}

function isBlank({ mine, new: next }: Conflict["parts"][number]) {
  return !`${mine}${next}`.trim();
}

function getRemovedText({ to = [], parts }: Conflict, plan: Plan) {
  const paths = to.map((id) => getPath(id, plan)).join(", ");
  const lines = parts.map((part) =>
    isBlank(part)
      ? `Line ${part.line}: no lines, or only empty ones`
      : `Line ${part.line}\n${indent(part.mine)}`,
  );
  return [
    `The new version does not have this file, and its code is in ${paths} now. It stays, because it has other lines than ours. Make the edits of the user in the new place, change the imports of this file, and delete it when nothing uses it any more. The lines of the user:`,
    ...lines,
  ].join("\n");
}

function getLinesText({ parts }: Conflict) {
  const texts = parts.map((part) => {
    if (isBlank(part)) {
      return `Line ${part.line}: only the empty lines are different`;
    }
    const mine = part.mine ? `mine:\n${indent(part.mine)}` : "mine: no lines";
    const next = part.new ? `new:\n${indent(part.new)}` : "new: no lines";
    return `Line ${part.line}\n${mine}\n${next}`;
  });
  return texts.join("\n");
}

/** A file that is only gone has nothing that the agent can merge. */
function canMerge({ kind, to }: Conflict) {
  return kind === "lines" || !!to?.length;
}

/** Whether a note must be next to the lines of a conflict. */
function isConflictNote({ code, path }: Plan["notes"][number], plan: Plan) {
  const conflict = plan.conflicts.find((conflict) => conflict.path === path);
  if (!conflict || !canMerge(conflict)) return false;
  // Such as a name without a new place, which the agent must know before it
  // deletes the file.
  if (code === "GONE") return conflict.kind === "removed";
  return code === "FORMAT" || code === "EARLIER";
}

// The lines of the user are then our own old ones. With them, the project would
// never get our change.
const formatSteps = {
  lines:
    "So the user probably changed nothing in this file. Take the new lines, in the format of the file, and keep a line of the user only when it is a real edit.",
  removed:
    "So the user probably changed nothing in this file. Move a line below to the new place only when it is a real edit.",
} satisfies Record<Conflict["kind"], string>;

function getConflictText(conflict: Conflict, plan: Plan) {
  const { path, kind } = conflict;
  // They say why there are so many lines, or lines that nobody changed.
  const notes = plan.notes.filter(
    (note) => note.path === path && isConflictNote(note, plan),
  );
  const isFormat = notes.some(({ code }) => code === "FORMAT");
  const formatStep = isFormat && formatSteps[kind];
  const text =
    kind === "removed"
      ? getRemovedText(conflict, plan)
      : getLinesText(conflict);
  return [path, getNotes(notes), formatStep, text].filter(Boolean).join("\n");
}

/** The files with something to merge, such as `button.tsx (2 places)`. */
function getMergePaths({ conflicts }: Plan) {
  return conflicts
    .filter(canMerge)
    .map(({ path, kind, parts }) =>
      kind === "removed"
        ? `${path} (the new version does not have this file)`
        : `${path} (${count(parts.length, "place")})`,
    );
}

/**
 * The lines that the agent brings into the code after an update, in parts that
 * each fit into an answer. Empty when there is nothing to merge.
 */
export function getMergeParts(plan: Plan) {
  const pieces = plan.conflicts.filter(canMerge).flatMap((conflict) => {
    const [start = "", ...rest] = splitText(
      getConflictText(conflict, plan),
      MAX_MERGE_BYTES,
    );
    return [
      start,
      ...rest.map((text) => `${conflict.path}, continued\n${text}`),
    ];
  });
  const parts: string[] = [];
  for (const piece of pieces) {
    const text = joinBlocks(parts.at(-1), piece);
    if (parts.length && getByteLength(text) <= MAX_MERGE_BYTES) {
      parts[parts.length - 1] = text;
    } else {
      parts.push(piece);
    }
  }
  return parts;
}

const MERGE_STEP =
  "Now change these places yourself, so that the code has both: what the user changed, and what the new version changed, such as another name. Where only one can stay, such as two values for the same thing, keep the one of the user, unless the text of a file above says something else. Check the imports of these files too. Then tell the user in one line for each place what you did.";

function getMergeStep(project: string, page: number, pageCount: number) {
  if (page >= pageCount) return MERGE_STEP;
  const call = getCall("update", { project, page: page + 1 });
  return `There are more lines than one answer can have. First get the next part, because only this server has it: ${call}`;
}

export interface GetMergeTextParams {
  project: string;
  /** From `getMergeParts` of the last update in this project. */
  parts?: string[];
  page: number;
}

/** A later part of the lines to merge. Undefined when there is none. */
export function getMergeText({ project, parts, page }: GetMergeTextParams) {
  const text = parts?.[page - 1];
  if (!parts || text == null) return;
  return joinBlocks(
    `The lines to bring into ${project}, part ${page} of ${parts.length}. The numbers of the lines are from before your changes.`,
    text,
    getMergeStep(project, page, parts.length),
  );
}

export interface GetUpdateTextParams {
  plan: Plan;
  isApplied: boolean;
  /**
   * From `getMergeParts` of an earlier update to the same version. The agent
   * maybe never got that answer, and no file has the new lines.
   */
  earlierParts?: string[];
  notice?: string;
}

export function getUpdateText({
  plan,
  isApplied,
  earlierParts = [],
  notice,
}: GetUpdateTextParams) {
  const { project, from, to, latest, write, remove, kept, notes } = plan;
  if (!write.length && !remove.length) {
    const [earlierPart] = earlierParts;
    const text = joinBlocks(
      `Nothing to update. ${project} has Ariakit ${to}.`,
      // An agent can take it from the ariakit.json of the project.
      to !== latest
        ? 'For the newest version, call update without "version".'
        : undefined,
      getNotes(notes),
      getPackagesText(plan),
      ...(earlierPart
        ? [
            "The last update left the new lines below to you. If you did not get that answer, bring them in now. Otherwise, nothing is left to do.",
            earlierPart,
            getMergeStep(project, 1, earlierParts.length),
          ]
        : []),
    );
    return addNotice(text, notice);
  }
  const more = "There are more changes than one answer can have.";
  const versions = from === to ? to : `${from} to ${to}`;
  const goneFiles = plan.conflicts.filter((conflict) => !canMerge(conflict));
  // A long answer loses its end. What no other place has comes first.
  const getBody = (notes: Plan["notes"]) =>
    joinBlocks(
      getPathList(
        "Files that the new version does not have, and that stay because the user changed them:",
        goneFiles.map(({ path }) => path),
      ),
      getPathList(
        "Deleted files:",
        remove.map(({ path }) => path),
      ),
      getPathList("Files that keep the edits of the user:", kept),
      getNotes(notes),
      getWrittenFiles(plan),
    );
  if (isApplied) {
    const parts = getMergeParts(plan);
    const [part] = parts;
    const merge =
      part &&
      joinBlocks(
        'The user and Ariakit changed the same lines in the files below. They have the lines of the user ("mine"), so no edit is lost, but the lines of the new version ("new") are missing:',
        part,
      );
    return getLimitedText({
      header: joinBlocks(
        `Updated ${project} (Ariakit ${versions}).`,
        merge || undefined,
      ),
      body: getBody(notes.filter((note) => !isConflictNote(note, plan))),
      cut: `${more} Git shows all of them.`,
      footer: joinBlocks(
        getPackagesText(plan),
        "This tool changed only the Ariakit files. Other files can still use a name or a prop that is different now.",
        part && getMergeStep(project, 1, parts.length),
      ),
      notice,
    });
  }
  const command = getUpdateCommand({ project, isDryRun: true });
  const call = getCall("update", { project, version: to, apply: true });
  return getLimitedText({
    header: `The plan for ${project} (Ariakit ${versions}). Nothing changed yet.`,
    body: joinBlocks(
      getPathList(
        "The user and Ariakit changed the same lines in these files. They keep the lines of the user, and after the update you bring in the new ones:",
        getMergePaths(plan),
      ),
      getBody(notes),
    ),
    cut: `${more} The user can see all of them in the terminal: ${command}`,
    footer: joinBlocks(
      getPackagesText(plan),
      `Show this plan to the user. To write it: ${call}`,
    ),
    notice,
  });
}
