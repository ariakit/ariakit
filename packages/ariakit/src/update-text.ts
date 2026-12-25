// The texts of `update` for a person at the terminal.
import { diffIndices } from "node-diff3";
import { readText } from "./merge.ts";
import type { Conflict, NoteCode, Plan } from "./protocol.ts";
import type { PlanOutcome } from "./run-plan.ts";
import { getPath, isChosenPath } from "./update-files.ts";

/** How many lines of each side a conflict shows. `--json` has all of them. */
const MAX_LINES = 20;

/** How many new or deleted files the short plan names. */
const MAX_PATHS = 5;

/** How many equal lines a difference has around each change. */
const CONTEXT_LINES = 3;

function countFiles(count: number) {
  return count === 1 ? "1 file" : `${count} files`;
}

/** A new version can bring many files, and `--dry-run` shows all of them. */
function getShortList(paths: string[]) {
  const shown = paths.slice(0, MAX_PATHS).join(", ");
  const count = paths.length - MAX_PATHS;
  return count > 0 ? `${shown}, and ${count} more` : shown;
}

function getChangeCount({ write, remove }: Plan) {
  return write.length + remove.length;
}

/** A plan can install a package and change no file. */
export function hasChanges(plan: Plan) {
  return getChangeCount(plan) > 0 || !!plan.install;
}

/** What a person must know or check, with a line for each note. */
function getNotesText({ notes }: Pick<Plan, "notes">) {
  return notes.map(({ message }) => message).join("\n");
}

/** The part of the text that says what an update does, without the notes. */
export function getPlanText(plan: Plan) {
  const { from, to, write, remove, kept, install } = plan;
  const count = getChangeCount(plan);
  const newFiles = write.filter(({ before }) => before == null);
  const rows = [
    ["Edits", count && kept.length ? `yours stay in ${kept.join(", ")}` : ""],
    ["New", getShortList(newFiles.map(({ path }) => path))],
    ["Deleted", getShortList(remove.map(({ path }) => path))],
    // Some shells of Windows do not know `&&`.
    ["Packages", install?.commands.join(`\n${" ".repeat(10)}`) ?? ""],
  ] as const;
  const version =
    from === to ? `Version ${to}` : `Version ${to} (from ${from})`;
  return [
    count
      ? `${version} changes ${countFiles(count)}.`
      : `This project has the newest version already, ${to}.`,
    ...rows
      .filter(([, text]) => text)
      .map(([name, text]) => `${name.padEnd(10)}${text}`),
  ].join("\n");
}

interface UpdateOutcome extends PlanOutcome {
  /** The files of `--mine` and `--new`, as the person wrote them. */
  sides: string[];
}

/**
 * The answer after an update that changed something. `isInstalled` is false
 * with `--no-install`. The notes are here, because the output of a package
 * manager can hide what comes before it.
 */
function getDoneText({ plan, isInstalled, sides }: UpdateOutcome) {
  const { to, install } = plan;
  const count = getChangeCount(plan);
  const lines: string[] = [];
  if (count) {
    lines.push(`Updated ${countFiles(count)} to version ${to}.`);
  }
  if (install && isInstalled) {
    lines.push("Installed the packages.");
  } else if (install) {
    lines.push("Now install the packages:", ...install.commands);
  }
  const notes = getNotesText(plan);
  if (notes) {
    lines.push(notes);
  }
  // No program finds a prop that is different now.
  lines.push("Now run the type check of this project.");
  const isRemoved = (side: string) =>
    plan.remove.some(({ path }) => isChosenPath(path, side));
  const isUnused = (side: string) =>
    plan.notes.some(
      ({ code, path }) =>
        code === "UNUSED" && path != null && isChosenPath(path, side),
    );
  const files = [...new Set(sides)].filter(
    (side) => !isRemoved(side) && !isUnused(side),
  );
  if (count && files.length) {
    // The other side of a conflict can have an import that the code needs.
    lines.push(`Imports can be missing or double in ${files.join(", ")}.`);
  }
  return lines.join("\n");
}

/** Without the line break at the end, which most files have. */
function getLines(text: string | null) {
  if (!text) return [];
  return readText(text).text.replace(/\n$/, "").split("\n");
}

interface DiffFile {
  path: string;
  before: string | null;
  text: string | null;
}

/** The difference of one file, as `git diff` shows it. */
function getFileDiff({ path, before, text }: DiffFile) {
  const oldLines = getLines(before);
  const newLines = getLines(text);
  const changes = diffIndices(oldLines, newLines).map(
    ({ buffer1, buffer2 }) => ({
      oldStart: buffer1[0],
      oldEnd: buffer1[0] + buffer1[1],
      newStart: buffer2[0],
      newEnd: buffer2[0] + buffer2[1],
    }),
  );
  // Changes that are close to each other share their equal lines.
  const groups: (typeof changes)[] = [];
  for (const change of changes) {
    const last = groups.at(-1)?.at(-1);
    if (last && change.oldStart - last.oldEnd <= CONTEXT_LINES * 2) {
      groups.at(-1)?.push(change);
    } else {
      groups.push([change]);
    }
  }
  const result = [
    `--- ${before == null ? "/dev/null" : `a/${path}`}`,
    `+++ ${text == null ? "/dev/null" : `b/${path}`}`,
  ];
  const getRange = (start: number, end: number) =>
    `${start === end ? start : start + 1},${end - start}`;
  for (const group of groups) {
    const [first] = group;
    const last = group.at(-1);
    if (!first || !last) continue;
    const context = Math.min(CONTEXT_LINES, first.oldStart);
    const oldStart = first.oldStart - context;
    const oldEnd = Math.min(last.oldEnd + CONTEXT_LINES, oldLines.length);
    const newStart = first.newStart - context;
    const newEnd = last.newEnd + oldEnd - last.oldEnd;
    const oldRange = getRange(oldStart, oldEnd);
    result.push(`@@ -${oldRange} +${getRange(newStart, newEnd)} @@`);
    let position = oldStart;
    for (const change of group) {
      result.push(
        ...oldLines.slice(position, change.oldStart).map((line) => ` ${line}`),
        ...oldLines
          .slice(change.oldStart, change.oldEnd)
          .map((line) => `-${line}`),
        ...newLines
          .slice(change.newStart, change.newEnd)
          .map((line) => `+${line}`),
      );
      position = change.oldEnd;
    }
    result.push(...oldLines.slice(position, oldEnd).map((line) => ` ${line}`));
  }
  if (!groups.length) {
    result.push("Only the line breaks are different.");
  }
  return result.join("\n");
}

/** The whole difference, which only `--dry-run` shows. */
function getDiffText({ write, remove }: Pick<Plan, "write" | "remove">) {
  return [...write, ...remove.map((file) => ({ ...file, text: null }))]
    .sort((a, b) => (a.path < b.path ? -1 : 1))
    .map(getFileDiff)
    .join("\n\n");
}

/** Says what `update` did, or what it would do. */
export function getUpdateText(outcome: UpdateOutcome) {
  const { plan, isDryRun } = outcome;
  const isChanged = hasChanges(plan);
  if (isChanged && !isDryRun) return getDoneText(outcome);
  const texts = [
    // The difference can be long, so what a person must know is after it.
    getDiffText(plan),
    getPlanText(plan),
    getNotesText(plan),
    isChanged && "Nothing was written.",
  ];
  return texts.filter(Boolean).join("\n\n");
}

/** One side of a conflict, with its name before the first line. */
function getSideText(name: string, text: string) {
  const lines = text ? text.split("\n") : ["(nothing)"];
  const shown = lines.slice(0, MAX_LINES);
  if (lines.length > shown.length) {
    shown.push(`(${lines.length - shown.length} more lines)`);
  }
  return shown
    .map((line, index) => `  ${(index ? "" : name).padEnd(7)}${line}`.trimEnd())
    .join("\n");
}

function getConflictText(
  { path, kind, to = [], parts }: Conflict,
  { folders, notes }: Plan,
) {
  const getNote = (code: NoteCode) =>
    notes.find((note) => note.code === code && note.path === path);
  const format = getNote("FORMAT");
  // The whole file is different then, and the lines say nothing.
  if (format) return `${path}\n  ${format.message}`;
  const lines = [path];
  if (kind === "removed") {
    const paths = to.map((id) => getPath(id, { folders })).join(", ");
    const homes = paths ? ` Its names are in ${paths} now.` : "";
    lines[0] += `: the new version does not have this file.${homes}`;
  }
  // The version is a guess. When it is wrong, it explains the conflict.
  const earlier = getNote("EARLIER");
  if (earlier) {
    lines.push(`  ${earlier.message}`);
  }
  for (const part of parts) {
    // A side with one empty line has the same text as a side with no line.
    if (kind === "lines" && !`${part.mine}${part.new}`.trim()) {
      lines.push(`  line ${part.line}: only the empty lines are different`);
      continue;
    }
    lines.push(`  line ${part.line}`, getSideText("yours", part.mine));
    if (kind === "removed") continue;
    lines.push(getSideText("new", part.new));
  }
  return lines.join("\n");
}

/**
 * Both sides of each conflict. The next step comes after the error, and it
 * names only the files that have no choice yet.
 */
export function getConflictsText(plan: Plan, hasChoices: boolean) {
  const texts = plan.conflicts.map((conflict) =>
    getConflictText(conflict, plan),
  );
  const intro = `Some of your edits do not fit version ${plan.to}, so nothing was written. Choose a side for the lines below. All other changes of both sides stay.`;
  const paragraphs = [intro, ...texts];
  if (hasChoices) {
    // At the end, next to the step that it is about.
    paragraphs.push(
      "Keep each --mine and --new that the command has already, and add the choices below.",
    );
  }
  // The error comes directly after this text.
  return `${paragraphs.join("\n\n")}\n`;
}
