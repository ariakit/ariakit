import { getCommand } from "../next-steps.ts";
import type { AddOptions, Conflict, Plan } from "../protocol.ts";
import { getPath, isChosenPath } from "../update-files.ts";
import {
  addNotice,
  getCall,
  getLimitedText,
  GUIDE_HINT,
  joinBlocks,
} from "./answer.ts";
import { getByteLength, MAX_ANSWER_BYTES } from "./pages.ts";

export const ADD_DESCRIPTION =
  'Add Ariakit UI components to a React project. It creates the component files with everything that they need, and one import in the stylesheet. The first add in a project needs "folders", "css", and "useClient", and ariakit.json keeps them. For the name of an example, it adds the components that the example uses, and not the example. It never replaces a file. It runs the formatter and the linter that the project has installed. It does not install npm packages: the answer has their names and versions.';

export const UPDATE_DESCRIPTION =
  "Update the Ariakit UI components of a React project to the newest version, and keep the edits of the user. It changes only the Ariakit files: when a name moves to another file, the answer says it, and you change the imports in your other files. It runs the formatter that the project has installed. Call it when the user wants the newest version, or after they said yes to an update, such as for a component that only the newest version has. You do not need the number of a version. Without apply, it changes nothing and returns the plan. Show the plan to the user, and then call it again with apply: true. When the user and Ariakit changed the same lines, it changes nothing, and the user chooses which ones to keep.";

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

/** The files with a conflict for which the person chose a side. */
export interface UpdateChoices {
  mine?: string[];
  new?: string[];
}

export interface GetUpdateTextParams {
  plan: Plan;
  isApplied: boolean;
  choices: UpdateChoices;
  notice?: string;
}

/** The call that goes on with the same version and the same choices. */
function getNextCall(
  { project, to }: Plan,
  choices: UpdateChoices,
  apply?: true,
) {
  return getCall("update", {
    project,
    version: to,
    mine: choices.mine?.length ? choices.mine : undefined,
    new: choices.new?.length ? choices.new : undefined,
    apply,
  });
}

interface GetUpdateCommandParams {
  project: string;
  choices?: UpdateChoices;
  isDryRun?: boolean;
}

/** What a person runs in the terminal in place of this tool. */
export function getUpdateCommand({
  project,
  choices = {},
  isDryRun,
}: GetUpdateCommandParams) {
  return getCommand(
    "update",
    "--cwd",
    project,
    ...(choices.mine ?? []).flatMap((path) => ["--mine", path]),
    ...(choices.new ?? []).flatMap((path) => ["--new", path]),
    ...(isDryRun ? ["--dry-run"] : []),
  );
}

/** The other side of a conflict can have an import that the code needs. */
function getSidesText({ remove }: Plan, choices: UpdateChoices) {
  const isRemoved = (side: string) =>
    remove.some(({ path }) => isChosenPath(path, side));
  const sides = [...(choices.mine ?? []), ...(choices.new ?? [])];
  const files = [...new Set(sides)].filter((side) => !isRemoved(side));
  if (!files.length) return;
  return `Imports can be missing or double in ${files.join(", ")}.`;
}

/** What a person must know about the command in place of this tool. */
export function getUpdateCommandHint(isDryRun: boolean) {
  const first = isDryRun
    ? "The same command without --dry-run writes the update."
    : "This command takes the newest version of Ariakit.";
  return `${first} It also changes imports in the other files, and installs the packages.`;
}

export function getUpdateText({
  plan,
  isApplied,
  choices,
  notice,
}: GetUpdateTextParams) {
  const { project, from, to, latest, write, remove, kept, notes } = plan;
  if (!write.length && !remove.length) {
    const text = joinBlocks(
      `Nothing to update. ${project} has Ariakit ${to}.`,
      // An agent can take it from the ariakit.json of the project.
      to !== latest
        ? 'For the newest version, call update without "version".'
        : undefined,
      getNotes(notes),
      getPackagesText(plan),
    );
    return addNotice(text, notice);
  }
  // A long answer loses its end. What the user can lose comes first, and then
  // the notes, because no other place has them.
  const body = joinBlocks(
    getPathList(
      'Files that lose lines of the user, because of "new":',
      choices.new ?? [],
    ),
    getPathList(
      "Deleted files:",
      remove.map(({ path }) => path),
    ),
    getPathList("Files that keep the edits of the user:", kept),
    getNotes(notes),
    getWrittenFiles(plan),
  );
  const more = "There are more changes than one answer can have.";
  const versions = from === to ? to : `${from} to ${to}`;
  if (isApplied) {
    return getLimitedText({
      header: `Updated ${project} (Ariakit ${versions}).`,
      body,
      cut: `${more} Git shows all of them.`,
      footer: joinBlocks(
        getPackagesText(plan),
        getSidesText(plan, choices),
        "This tool changed only the Ariakit files. Other files can still use a name or a prop that is different now.",
      ),
      notice,
    });
  }
  const command = getUpdateCommand({ project, choices, isDryRun: true });
  return getLimitedText({
    header: `The plan for ${project} (Ariakit ${versions}). Nothing changed yet.`,
    body,
    cut: `${more} The user can see all of them in the terminal: ${command}`,
    footer: joinBlocks(
      getPackagesText(plan),
      `Show this plan to the user. To write it: ${getNextCall(plan, choices, true)}`,
    ),
    notice,
  });
}

function indent(text: string) {
  return text.trimEnd().replace(/^/gm, "  ");
}

function getRemovedText({ to = [], parts }: Conflict, plan: Plan) {
  const paths = to.map((id) => getPath(id, plan));
  const sentences = [
    "The new version does not have this file, and the user changed it.",
    paths.length && `Its code is in ${paths.join(", ")} now.`,
    '"mine" keeps the file, and "new" deletes it.',
    parts.length && "The lines of the user:",
  ];
  const lines = parts.map(({ line, mine }) =>
    mine.trim()
      ? `Line ${line}\n${indent(mine)}`
      : `Line ${line}: no lines, or only empty ones`,
  );
  return [sentences.filter(Boolean).join(" "), ...lines].join("\n");
}

function getLinesText({ parts }: Conflict) {
  const texts = parts.map(({ line, ...part }) => {
    if (!`${part.mine}${part.new}`.trim()) {
      return `Line ${line}: only the empty lines are different`;
    }
    const mine = part.mine ? `mine:\n${indent(part.mine)}` : "mine: no lines";
    const next = part.new ? `new:\n${indent(part.new)}` : "new: no lines";
    return `Line ${line}\n${mine}\n${next}`;
  });
  return texts.join("\n");
}

function getConflictText(conflict: Conflict, plan: Plan) {
  const { path, kind } = conflict;
  // The other notes are about names, and before a choice nobody knows where
  // these will be.
  const notes = getNotes(
    plan.notes.filter(
      (note) =>
        note.path === path &&
        (note.code === "FORMAT" || note.code === "EARLIER"),
    ),
  );
  const text =
    kind === "removed"
      ? getRemovedText(conflict, plan)
      : getLinesText(conflict);
  return [path, notes, text].filter(Boolean).join("\n");
}

export interface GetConflictsTextParams {
  message: string;
  plan: Plan;
  choices: UpdateChoices;
  onShow?: (conflict: Conflict) => void;
  notice?: string;
}

/**
 * Has all lines of a file or none, so that nobody takes the new version of a
 * file after they saw only a part of their own lines.
 */
export function getConflictsText({
  message,
  plan,
  choices,
  onShow,
  notice,
}: GetConflictsTextParams) {
  const { project, conflicts } = plan;
  const isOpen = (choice: string) =>
    conflicts.some(({ path }) => isChosenPath(path, choice));
  // These have a conflict again, so the next call needs a new choice.
  const refused = choices.new?.filter(isOpen) ?? [];
  const taken = {
    ...choices,
    new: choices.new?.filter((choice) => !isOpen(choice)),
  };

  const steps = [
    'Show the lines to the user, and ask which ones to keep in each file. Do not choose for the user, because "new" deletes the lines of the user.',
    'Then call update again. Add each file to "mine" to keep the lines of the user, or to "new" to take the new lines. When the user wants both, add the file to "mine", and write the new lines into it after the update.',
    // Without `apply`, because nobody saw a plan with these choices yet.
    // Without the files of this answer, the same call only gives this answer
    // again.
    `This call returns the plan, and changes nothing: ${getNextCall(plan, taken)}`,
  ];
  const getAnswer = (shown: Conflict[], tooLong: Conflict[] = []) => {
    const left = conflicts.filter(
      (conflict) => !shown.includes(conflict) && !tooLong.includes(conflict),
    );
    const tooLongPaths = tooLong.map(({ path }) => path);
    const command = getUpdateCommand({
      project,
      choices: { ...taken, new: [...(taken.new ?? []), ...tooLongPaths] },
    });
    const getPaths = (title: string, list: Conflict[]) =>
      getPathList(
        title,
        list.map(({ path }) => path),
      );
    // The complete call, because the last one can have these files in "new".
    const mine = [...(taken.mine ?? []), ...tooLongPaths];
    const longCall = getNextCall(plan, { ...taken, mine });
    const longStep = `Ask the user what they want. To keep the lines of the user, this call returns the plan, and changes nothing: ${longCall}`;
    const early = refused.filter(
      (choice) => !tooLongPaths.some((path) => isChosenPath(path, choice)),
    );
    return addNotice(
      joinBlocks(
        message,
        early.length
          ? `This call has "new" for ${early.join(", ")}, but no answer had these lines of the user yet. Ask the user again.`
          : undefined,
        ...shown.map((conflict) => getConflictText(conflict, plan)),
        getPaths(
          "This answer would be too long with the lines of the files below. Do not choose a side for them yet. When each file above has a side, the next answer has more lines:",
          left,
        ),
        getPaths(
          `These files have too many lines for an answer, so this tool takes only "mine" for them, which keeps the lines of the user. When the user wants the new lines, they look at their own lines in these files first, and then run this in the terminal: ${command}`,
          tooLong,
        ),
        ...(shown.length ? steps : [longStep]),
      ),
      notice,
    );
  };
  const fits = (shown: Conflict[], tooLong?: Conflict[]) =>
    getByteLength(getAnswer(shown, tooLong)) <= MAX_ANSWER_BYTES;

  const tooLong: Conflict[] = [];
  // Each file in this list makes the answer longer, so another file can be too
  // long after that.
  for (let count = -1; count < tooLong.length;) {
    count = tooLong.length;
    for (const conflict of conflicts) {
      if (tooLong.includes(conflict)) continue;
      if (fits([conflict], tooLong)) continue;
      tooLong.push(conflict);
    }
  }
  const shown: Conflict[] = [];
  for (const conflict of conflicts) {
    if (tooLong.includes(conflict)) continue;
    if (!fits([...shown, conflict], tooLong)) continue;
    shown.push(conflict);
  }
  for (const conflict of shown) {
    onShow?.(conflict);
  }
  return getAnswer(shown, tooLong);
}
