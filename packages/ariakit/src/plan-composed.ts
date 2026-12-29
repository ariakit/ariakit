// Plans what `add` does with the files of our components, the stylesheet, and
// `ariakit.json`.
import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import { getOrigin } from "./api.ts";
import { changeFiles } from "./change-files.ts";
import type {
  ChangedFile,
  EditedAnswer,
  EditedCode,
  FileChanges,
} from "./change-files.ts";
import { ComposeError } from "./compose/compose.ts";
import type { Model } from "./compose/model.ts";
import { CONFIG_FILE, formatConfig, parseConfig } from "./config.ts";
import { readTextFile } from "./files.ts";
import type { FileFormat } from "./format-files.ts";
import { readText, writeText } from "./merge.ts";
import { getCommand } from "./next-steps.ts";
import { findFilesInWay, readComposedFiles } from "./own-files.ts";
import { createProjectComposer, placeComposedPath } from "./place-composed.ts";
import type { ComposedProject } from "./place-composed.ts";
import type { Project } from "./project.ts";
import type {
  Client,
  FilesAnswer,
  Manifest,
  Name,
  Plan,
  ProjectConfig,
  Result,
} from "./protocol.ts";
import { CodeError } from "./split-code.ts";
import { placeStylesheet } from "./stylesheet.ts";

type Write = Plan["write"][number];

export interface PlanComposedParams {
  client: Client;
  project: Project;
  config: ProjectConfig;
  answer: FilesAnswer;
  model: Model;
  fileFormat: FileFormat;
  edited?: EditedAnswer;
}

export interface PlannedComposed {
  write: Write[];
  remove: Plan["remove"];
  kept: string[];
  notes: Plan["notes"];
  /** The files of somebody else that are in the way. */
  taken: string[];
  /** The version with the composed files of the project. */
  manifest: Manifest;
  /** The examples of the answer, for this project. */
  examples: Pick<FilesAnswer, "manifest" | "files">;
}

const listFormat = new Intl.ListFormat("en");

/** The names of the components that these items bring. */
export function getComponentNames({ manifest }: FilesAnswer, model: Model) {
  const names = Object.entries(manifest.items).flatMap(([name, item]) => {
    if (item.type === "component") return name.replace(/^ui\//, "");
    // An example imports only components.
    return item.own.flatMap((id) =>
      Object.values(manifest.files[id]?.imports ?? {}).flatMap(
        (target) =>
          /^components\/([\w-]+)(?:\.styles)?\.tsx?$/.exec(target)?.[1] ?? [],
      ),
    );
  });
  // Without Ariakit Plus, `ui/*` leaves out the ones that need it.
  return [...new Set(names)].filter((name) => model.components.includes(name));
}

function getEditedNote(
  client: Client,
  codes: EditedCode[],
  isSplit: boolean,
): Plan["notes"] {
  const who = client === "mcp" ? "The user" : "You";
  return codes.map(({ name, path, fits }) => {
    const start = `${who} changed ${name} in ${path}`;
    const reason = fits ? "" : ", and the change has no other place";
    const message = isSplit
      ? `${start}. The code that it shares now moved to other files, and the change is still there.`
      : `${start}${reason}, so it stayed whole, and other files have their own copy of the shared code.`;
    const step = client === "mcp" ? " Tell the user." : "";
    return { code: "EDITED", path, message: `${message}${step}` } as const;
  });
}

/** Says which code of the person some of our code does not use any more. */
export function getUnusedNotes({ unusedNames }: FileChanges): Plan["notes"] {
  return unusedNames.map(({ name, path, home }) => {
    const message = `Our code that used your ${name} in ${path} is in another file now, and uses the one in ${home}. To use yours again, change it there.`;
    return { code: "UNUSED", path, message };
  });
}

function getNotes(
  client: Client,
  changes: FileChanges,
  brought: string[],
): Plan["notes"] {
  const { split, kept, formatPaths } = changes;
  const names = brought.map((name) => `ui/${name}`);
  return [
    ...getEditedNote(client, split, true),
    ...getEditedNote(client, kept, false),
    ...getUnusedNotes(changes),
    ...(names.length
      ? [
          {
            code: "BROUGHT",
            message: `Their files also have ${listFormat.format(names)}, which ${client === "mcp" ? "the project" : "you"} can use too.`,
          } as const,
        ]
      : []),
    ...formatPaths.map((path) => {
      const message = `${path} had another format than ours, and this project has no formatter that we know, so its new text has our format.`;
      return { code: "FORMAT", path, message } as const;
    }),
  ];
}

/** A file of ours that the person left with a syntax error. */
export function getCodeFailure({ message }: CodeError) {
  return { ok: false, code: "CONFIG", message } as const;
}

/**
 * Says why the project has components that this answer does not have. Only the
 * manifest of a whole version says if it has them for other people.
 */
export function getMissingFailure(components: string[], manifest?: Manifest) {
  const names = components.map((name): Name => `ui/${name}`);
  const unknown = names.filter((name) => manifest && !manifest.items[name]);
  // Such as a wrong name after a merge of two branches.
  if (unknown.length) {
    const message = `${CONFIG_FILE} has ${listFormat.format(unknown)} in "components", but the version ${manifest?.version} has no such component.`;
    return { ok: false, code: "CONFIG", message } as const;
  }
  const list = listFormat.format(names);
  const verb = names.length > 1 ? "need" : "needs";
  const reason = manifest
    ? `${verb} Ariakit Plus`
    : `${verb} Ariakit Plus, or ${names.length > 1 ? "are" : "is"} in no version of ours`;
  const message = `This project has ${list}, which ${reason}. All components can share code, so only a person who can get each of them can change them here.`;
  const url = new URL("/plus", getOrigin()).href;
  const data = { url, command: getCommand("list") };
  return { ok: false, code: "PLUS", message, data } as const;
}

/** Whether a stylesheet has all variables of our theme already. */
function hasTheme(css: string, globals: string) {
  const properties = globals.match(/--[\w-]+(?=:)/g) ?? [];
  return (
    properties.length > 0 &&
    properties.every((property) => css.includes(`${property}:`))
  );
}

/**
 * Gives the new files the format of the project, and finds what somebody else
 * has in their place.
 */
export async function planChangedFiles(
  project: string,
  files: ChangedFile[],
  fileFormat: FileFormat,
) {
  const newTexts = await fileFormat.format(
    files.flatMap(({ path, text, before }) =>
      text != null && before == null ? [{ path, text }] : [],
    ),
  );
  const write: Write[] = [];
  const remove: Plan["remove"] = [];
  for (const { path, text, before } of files) {
    if (text != null) {
      write.push({ path, text: newTexts.get(path) ?? text, before });
    } else if (before != null) {
      remove.push({ path, before });
    }
  }
  const newFiles = write.filter(({ before }) => before == null);
  const removed = new Set(remove.map(({ path }) => path));
  // Our own old file can have the name of the new one with another ending.
  const taken = findFilesInWay(project, newFiles).filter(
    (path) => !removed.has(path),
  );
  for (const file of newFiles) {
    // With the same text, it is the file that we want.
    if (taken.includes(file.path)) continue;
    if (!existsSync(join(project, file.path))) continue;
    file.before = readTextFile(join(project, file.path));
  }
  const removedStyles = remove
    .map(({ path }) => path)
    .filter((path) => path.endsWith(".css"));
  return { write, remove, taken, removedStyles };
}

interface PlanStylesheetParams {
  project: Project;
  config: ProjectConfig;
  version: ComposedProject["version"];
  removedStyles: string[];
  fileFormat: FileFormat;
  /** The paths of more CSS files, which come after ours. */
  otherStyles?: string[];
}

/** Plans the stylesheet of the person. */
export async function planStylesheet({
  project,
  config,
  version,
  removedStyles,
  fileFormat,
  otherStyles = [],
}: PlanStylesheetParams): Promise<Result<Write>> {
  const { folders } = config;
  const styles = version.styleOrder.map((id) => placeComposedPath(id, folders));
  const path = config.css;
  // The file would import itself.
  if (styles.includes(posix.normalize(path))) {
    const message = `${path} cannot be the stylesheet, because this is a file of ours. Choose the stylesheet that your app loads.`;
    return { ok: false, code: "CONFIG", message };
  }
  const before = readTextFile(join(project.path, path));
  if (before == null) {
    const message = `${CONFIG_FILE} has ${path} as the stylesheet, but this file is not there.`;
    return { ok: false, code: "CONFIG", message };
  }
  const getGlobals = async () => {
    const { globals } = version;
    // After the first `add`, the theme belongs to the person.
    if (project.config || hasTheme(before, globals)) return;
    const texts = await fileFormat.format([{ path, text: `${globals}\n` }]);
    return (texts.get(path) ?? globals).trim();
  };
  const text = placeStylesheet({
    css: before,
    path,
    styles: [...styles, ...otherStyles],
    removed: removedStyles,
    globals: await getGlobals(),
  });
  return { ok: true, value: { path, text, before } };
}

export async function planConfig(
  { configText }: Project,
  config: ProjectConfig,
  fileFormat: FileFormat,
): Promise<Write> {
  const text = formatConfig(config);
  const current = configText == null ? null : parseConfig(configText);
  // A formatter can have another format, so only a new value is a change.
  const isSame =
    current?.ok && current.value && formatConfig(current.value) === text;
  if (isSame && configText != null) {
    return { path: CONFIG_FILE, text: configText, before: configText };
  }
  // The options of a formatter can allow what we cannot read, such as a comma
  // after the last value.
  const canRead = (text: string) => parseConfig(text).ok;
  const texts = await fileFormat.format([{ path: CONFIG_FILE, text, canRead }]);
  const newText = texts.get(CONFIG_FILE) ?? text;
  return {
    path: CONFIG_FILE,
    text:
      configText == null
        ? newText
        : writeText(readText(newText).text, readText(configText)),
    before: configText,
  };
}

/** Plans the files of the components, the stylesheet, and `ariakit.json`. */
export async function planComposed({
  client,
  project,
  config,
  answer,
  model,
  fileFormat,
  edited,
}: PlanComposedParams): Promise<Result<PlannedComposed>> {
  const { manifest } = answer;
  const { folders } = config;
  const composer = createProjectComposer({
    model,
    manifest,
    settings: config,
    packages: Object.keys(project.dependencies),
  });
  const { components: before, whole = {} } = config;
  const names = getComponentNames(answer, model);
  try {
    const plain = await composer.compose({ components: before, whole });
    const { mine, existing } = readComposedFiles(
      project.path,
      plain.version.manifest,
      folders,
    );
    // Before the first `add`, no file is ours. After it, `ui.css` stays also
    // without a component, because the stylesheet imports it.
    const isNew = !project.config;
    const base = isNew
      ? { texts: {}, pieces: {} }
      : // The person can import our files in another way than we do.
        await composer.compose({ components: before, whole, existing });
    const components = composer.add({ components: before, names, whole });
    let next: ComposedProject | undefined;
    const changes = await changeFiles({
      base,
      whole,
      mine: isNew ? new Map() : mine,
      importPath: config.imports?.components,
      forms: fileFormat.getForms(),
      answer: edited ?? (client === "mcp" ? "split" : undefined),
      getNext: async (whole) => {
        next = await composer.compose({ components, whole, existing });
        return next;
      },
    });
    if (!changes.ok && "failure" in changes) return changes.failure;
    if (!changes.ok) {
      const list = listFormat.format(changes.edited.map(({ name }) => name));
      const places = changes.edited.map(({ changedLines, path }) => {
        const lines = changedLines === 1 ? "1 line" : `${changedLines} lines`;
        return `${lines} in ${path}`;
      });
      const newNames = names
        .filter((name) => !before.includes(name))
        .map((name): Name => `ui/${name}`);
      const verb = newNames.length === 1 ? "needs" : "need";
      const message = `${listFormat.format(newNames)} ${verb} code from ${list}, which you changed (${listFormat.format(places)}).`;
      const data = { names: newNames, edited: changes.edited };
      return { ok: false, code: "EDITED", message, data };
    }
    if (!next) throw new Error("Nothing composed the files");
    const { version } = next;
    const { files } = changes.value;
    const { write, remove, taken, removedStyles } = await planChangedFiles(
      project.path,
      files,
      fileFormat,
    );
    const stylesheet = await planStylesheet({
      project,
      config,
      version,
      removedStyles,
      fileFormat,
    });
    if (!stylesheet.ok) return stylesheet;
    const newConfig = await planConfig(
      project,
      { ...config, components, whole: changes.value.whole },
      fileFormat,
    );
    const brought = components.filter(
      (name) => !before.includes(name) && !names.includes(name),
    );
    return {
      ok: true,
      value: {
        write: [...write, stylesheet.value, newConfig],
        remove,
        kept: changes.value.editedPaths,
        notes: getNotes(client, changes.value, brought),
        taken,
        manifest: version.manifest,
        examples: await composer.getExamples(answer.files, version.manifest),
      },
    };
  } catch (error) {
    if (error instanceof ComposeError) {
      return getMissingFailure(error.components);
    }
    if (error instanceof CodeError) return getCodeFailure(error);
    throw error;
  }
}
