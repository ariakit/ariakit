// Brings the files of our components in a project to another version.
import { changeFiles } from "./change-files.ts";
import type { LeftCode } from "./change-files.ts";
import { chooseSides } from "./choose-sides.ts";
import type { SideOptions } from "./choose-sides.ts";
import { ComposeError } from "./compose/compose.ts";
import { createCssFinder, createDocCssFinder } from "./compose/find-css.ts";
import type { Model } from "./compose/model.ts";
import type { FileFormat } from "./format-files.ts";
import {
  findImporters,
  findMovedKeys,
  moveKeys,
  moveNames,
} from "./move-names.ts";
import type { MovedKeys, MovedNames } from "./move-names.ts";
import { readComposedFiles } from "./own-files.ts";
import { createProjectComposer, placeComposedPath } from "./place-composed.ts";
import type { ComposedProject } from "./place-composed.ts";
import {
  getCodeFailure,
  getMissingFailure,
  getUnusedNotes,
  planChangedFiles,
  planConfig,
  planStylesheet,
} from "./plan-composed.ts";
import type { Project } from "./project.ts";
import type {
  Client,
  Conflict,
  FileId,
  Manifest,
  Plan,
  ProjectConfig,
  Result,
} from "./protocol.ts";
import type { ImportConfig } from "./source.ts";
import { CodeError, getUsedNames } from "./split-code.ts";

const listFormat = new Intl.ListFormat("en");

/** A version whose files the program can compose. */
export interface ModelVersion {
  version: string;
  manifest: Manifest;
  model: Model;
}

export interface UpdateComposedParams {
  client: Client;
  project: Project;
  config: ProjectConfig;
  /** How our files are written after the update. */
  settings: ImportConfig;
  current: ModelVersion;
  next: ModelVersion;
  fileFormat: FileFormat;
  sides: SideOptions;
  getSide?: (conflict: Conflict) => Conflict["side"];
}

export interface UpdatedComposed extends Pick<
  Plan,
  "write" | "remove" | "kept" | "conflicts" | "notes"
> {
  /** The files of somebody else that are in the way of a new file. */
  inWay: string[];
  /** The version with the composed files of the project. */
  manifest: Manifest;
}

/** Whether a piece is from a component, and not only from shared code. */
function isComponentKey(key: string) {
  return key.startsWith("components/");
}

/** Finds the exports of our files that are in another file now. */
function findMovedNames(
  base: ComposedProject,
  next: ComposedProject,
  filter = (_key: string) => true,
) {
  const homes = new Map<string, string>();
  for (const [path, pieces] of Object.entries(next.pieces)) {
    for (const { key, isExported } of pieces) {
      if (!isExported || !filter(key)) continue;
      homes.set(key, path);
    }
  }
  const names: MovedNames = new Map();
  for (const [path, pieces] of Object.entries(base.pieces)) {
    for (const { key, name, isExported } of pieces) {
      const home = homes.get(key);
      if (!isExported || !home || home === path) continue;
      names.set(path, (names.get(path) ?? new Map()).set(name, home));
    }
  }
  return names;
}

/** Finds the components that have the exports of an earlier one now. */
function findHomes(model: Model, movedKeys: MovedKeys) {
  const homes = new Map<string, Set<string>>();
  for (const { key, exported } of model.units) {
    const [name, home] = [key, movedKeys.get(key)].map(
      (key) => /^components\/([\w-]+)\./.exec(key ?? "")?.[1],
    );
    if (!exported || !name || !home || name === home) continue;
    homes.set(name, (homes.get(name) ?? new Set()).add(home));
  }
  return homes;
}

function getMovedNotes(names: MovedNames): Plan["notes"] {
  return [...names].flatMap(([path, homes]) =>
    [...Map.groupBy(homes, ([, home]) => home)].map(([home, list]) => {
      const verb = list.length > 1 ? "are" : "is";
      const text = listFormat.format(list.map(([name]) => name));
      const message = `${text} from ${path} ${verb} in ${home} now.`;
      return { code: "MOVED", path, message } as const;
    }),
  );
}

/** Says which names of our components the new version does not have. */
function getGoneNotes(
  base: ComposedProject,
  next: ComposedProject,
  gone: Manifest["gone"],
  moved: MovedNames,
): Plan["notes"] {
  return Object.entries(base.pieces).flatMap(([path, pieces]) => {
    if (!path.endsWith(".tsx")) return [];
    const names = new Set(
      next.pieces[path]?.flatMap(({ name, isExported }) =>
        isExported ? name : [],
      ),
    );
    // Our own files also export style recipes to each other.
    const lost = pieces.filter(
      ({ name, isExported, key }) =>
        isExported &&
        isComponentKey(key) &&
        !names.has(name) &&
        !moved.get(path)?.has(name),
    );
    return lost.map(({ name }) => {
      const file: FileId = `components/${path.replace(/^.*\//, "")}`;
      const hint = gone.findLast(
        (entry) => entry.file === file && entry.names.includes(name),
      )?.hint;
      const message = `${name} from ${path} is gone.`;
      return {
        code: "GONE",
        path,
        message: hint ? `${message} ${hint}` : message,
      } as const;
    });
  });
}

function componentModule(name: string) {
  return `components/${name}.ariakit.react.tsx`;
}

type GetUses = (key: string) => string[];

/** Finds what each piece of the files uses, in the code and in the styles. */
function createGetUses(base: ComposedProject, model: Model): GetUses {
  const pieces = new Map(
    Object.values(base.pieces).flatMap((list) =>
      list.map((piece) => [piece.key, piece] as const),
    ),
  );
  const units = new Map(model.units.map((unit) => [unit.key, unit]));
  const cssUnits = new Map(model.css.map((unit) => [unit.key, unit]));
  const findCssUnits = createCssFinder(model.css);
  const findDocUnits = createDocCssFinder(model.css);
  /** A merged style recipe has the first name of one that has more of them. */
  const getAliases = (key: string): string[] => {
    const { alias } = units.get(key) ?? {};
    return alias ? [key, ...getAliases(alias)] : [key];
  };
  return (key) => {
    const css = cssUnits.get(key);
    const piece = pieces.get(key);
    const getCodeUses = () => {
      if (!piece) return [];
      // The code of a style recipe that merged into it can use more.
      const targets = [key, ...(piece.merged ?? [])].flatMap(
        (key) =>
          units
            .get(key)
            ?.code.names.flatMap(({ target }) => getAliases(target)) ?? [],
      );
      const words = getUsedNames(piece.text);
      const used = targets.filter((target) =>
        words.has(pieces.get(target)?.name ?? ""),
      );
      const docUnits = findDocUnits(units.get(key)?.doc ?? "");
      return [...used, ...findCssUnits(piece.text), ...docUnits];
    };
    const uses = css ? css.uses : getCodeUses();
    return uses.filter((use) => pieces.has(use));
  };
}

interface FindLeftCodeParams {
  /** The names of the components that stay. */
  names: string[];
  /** All files of the project. */
  base: ComposedProject;
  model: Model;
  getUses: GetUses;
  folders: ProjectConfig["folders"];
}

/**
 * Finds the code that components need when they are not ours any more. A
 * project can have them from the time when they were free.
 */
function findLeftCode({
  names,
  base,
  model,
  getUses,
  folders,
}: FindLeftCodeParams): LeftCode[] {
  const baseKeys = new Set(
    Object.values(base.pieces).flatMap((list) => list.map(({ key }) => key)),
  );
  // A style recipe must come before the ones that extend it.
  const unitOrder = model.modules.flatMap((module) =>
    model.units.flatMap((unit) => (unit.module === module ? unit.key : [])),
  );
  const cssOrder = model.css.map(({ key }) => key);
  return names.flatMap((name) => {
    const module = componentModule(name);
    const keys = new Set<string>();
    const add = (key: string) => {
      if (keys.has(key) || !baseKeys.has(key)) return;
      keys.add(key);
      for (const use of getUses(key)) {
        add(use);
      }
    };
    for (const unit of model.units) {
      if (unit.module === module) {
        add(unit.key);
      }
    }
    const getCode = (order: string[], id: FileId) => {
      const path = placeComposedPath(id, folders);
      return order.flatMap((key) =>
        keys.has(key) ? { key, path, component: name } : [],
      );
    };
    return [
      ...getCode(unitOrder, `components/${name}.tsx`),
      ...getCode(cssOrder, `styles/${name}.css`),
    ];
  });
}

function getLeftNote(names: string[]): Plan["notes"] {
  if (!names.length) return [];
  const list = listFormat.format(names.map((name) => `ui/${name}`));
  const isOne = names.length === 1;
  const message = `${list} ${isOne ? "needs" : "need"} Ariakit Plus now. ${isOne ? "Its" : "Their"} code stays as it is, and update does not change it any more.`;
  return [{ code: "PLUS", message }];
}

export async function updateComposed({
  client,
  project,
  config,
  settings,
  current,
  next,
  fileFormat,
  sides: sideOptions,
  getSide,
}: UpdateComposedParams): Promise<Result<UpdatedComposed>> {
  const { components: allNames, whole = {} } = config;
  const hasItem = (name: string, { manifest }: ModelVersion) =>
    !!manifest.items[`ui/${name}`];
  // After a merge of two branches with different versions, the project can have
  // a component that only the new version has.
  const newNames = allNames.filter(
    (name) => !hasItem(name, current) && hasItem(name, next),
  );
  const names = allNames.filter((name) => !newNames.includes(name));
  const isNext = (name: string) => next.model.components.includes(name);
  // The new version can also have no component with the name.
  const isLocked = (name: string) => !isNext(name) && hasItem(name, next);
  const lockedNames = names.filter(isLocked);
  // Their files stay as they are, so nothing in them has another place.
  const lockedModules = lockedNames.map(componentModule);
  const movedKeys = findMovedKeys(
    current.model.units.filter(({ module }) => !lockedModules.includes(module)),
    next.model.units,
  );
  const getNewKey = (key: string) => movedKeys.get(key) ?? key;
  const oldKeys = new Map(Array.from(movedKeys, ([from, to]) => [to, from]));
  const newWhole = Object.fromEntries(
    Object.entries(whole).map(([key, merged]) => [
      getNewKey(key),
      merged.map(getNewKey),
    ]),
  );
  const packages = Object.keys(project.dependencies);
  const before = createProjectComposer({
    ...current,
    settings: config,
    packages,
  });
  const after = createProjectComposer({ ...next, settings, packages });
  const lockedNewNames = newNames.filter((name) => !isNext(name));
  if (lockedNewNames.length) {
    return getMissingFailure(lockedNewNames, next.manifest);
  }
  const homes = findHomes(current.model, movedKeys);
  // The project had this code, so it also gets the component that has it now.
  const homeNames = names.flatMap((name) => [...(homes.get(name) ?? [])]);
  const components = after.add({
    components: allNames.filter(isNext),
    names: homeNames.filter(isNext),
    whole: newWhole,
  });
  const others = names.filter((name) => !isNext(name));
  // The code of a component that moved goes along, so its file does not stay.
  const leftNames = others.filter((name) => isLocked(name) || !homes.has(name));
  try {
    const plain = await before.compose({ components: names, whole });
    const { mine, existing } = readComposedFiles(
      project.path,
      plain.version.manifest,
      config.folders,
    );
    const oldBase = await before.compose({
      components: names,
      whole,
      existing,
    });
    const base = moveKeys(oldBase, movedKeys);
    const { model } = current;
    const getUses = createGetUses(oldBase, model);
    const findCssUnits = createCssFinder(model.css);
    const allLeftCode = findLeftCode({
      names: leftNames,
      base: oldBase,
      model,
      getUses,
      folders: config.folders,
    }).map((code) => ({ ...code, key: getNewKey(code.key) }));
    // Two rules with the same name would both count, so our newer one is
    // enough.
    const nextFiles = (await after.compose({ components, whole: newWhole }))
      .pieces;
    const nextKeys = new Set(
      Object.values(nextFiles).flatMap((list) => list.map(({ key }) => key)),
    );
    const getCodePath = (name: string) =>
      placeComposedPath(`components/${name}.tsx`, config.folders);
    // An agent changes the app itself, so it only gets the names.
    const importers =
      client === "cli" && leftNames.some((name) => !isLocked(name))
        ? findImporters({
            project: project.path,
            settings,
            packages,
            ourPaths: new Set(Object.keys(base.texts)),
          })
        : new Map<string, string>();
    const possibleCode = allLeftCode
      .filter(({ key, path }) => !path.endsWith(".css") || !nextKeys.has(key))
      .map((code) => {
        const path = getCodePath(code.component);
        return {
          ...code,
          isGone: !isLocked(code.component),
          isUsed: mine.has(path) && importers.has(path),
        };
      });
    // Our other components can still need a style recipe with the name of one
    // that stays, and both cannot have the file.
    const getPlainPath = (path: string) => path.replace(/\.tsx?$/, "");
    const nextPaths = new Set(Object.keys(nextFiles).map(getPlainPath));
    const isTaken = ({ path }: LeftCode) => nextPaths.has(getPlainPath(path));
    if (possibleCode.some((code) => !code.isGone && isTaken(code))) {
      return getMissingFailure(lockedNames, next.manifest);
    }
    const takenNames = new Set(
      possibleCode.filter(isTaken).map(({ component }) => component),
    );
    const left = possibleCode.filter((code) => !takenNames.has(code.component));
    let composed: ComposedProject | undefined;
    const changes = await changeFiles({
      base,
      whole: newWhole,
      mine,
      importPath: config.imports?.components,
      left,
      getUses: (key) => getUses(oldKeys.get(key) ?? key).map(getNewKey),
      getStyles: (text) => findCssUnits(text).map(getNewKey),
      forms: fileFormat.getForms(),
      getNext: async (whole) => {
        composed = await after.compose({ components, whole, existing });
        return composed;
      },
      chooseSides: (conflicts) => {
        const chosen = chooseSides(
          conflicts.map(({ path }) => path),
          client === "mcp" ? { mine: [], new: [], rest: "mine" } : sideOptions,
        );
        if (!chosen.ok) return chosen;
        for (const conflict of conflicts) {
          if (chosen.value.has(conflict.path)) continue;
          const side = getSide?.(conflict);
          if (side) {
            chosen.value.set(conflict.path, side);
          }
        }
        return chosen;
      },
    });
    if (!changes.ok) {
      if ("failure" in changes) return changes.failure;
      throw new Error("An update never takes code apart");
    }
    if (!composed) throw new Error("Nothing composed the files");
    const { version } = composed;
    const { files, conflicts, editedPaths, formatPaths, goneHelpers } =
      changes.value;
    const { write, remove, taken, removedStyles } = await planChangedFiles(
      project.path,
      files,
      fileFormat,
    );
    const isDeleted = (path: string) =>
      files.some((file) => file.path === path && file.text == null) ||
      (!mine.has(path) && !files.some((file) => file.path === path));
    const leftPaths = new Set(
      left.flatMap(({ path }) => (isDeleted(path) ? [] : path)),
    );
    const movedNames = findMovedNames(base, composed);
    // The files of the app have notes of their own in the terminal, so there
    // the shared code needs no other one. An agent changes the app itself.
    const notedNames =
      client === "cli"
        ? findMovedNames(base, composed, isComponentKey)
        : movedNames;
    for (const path of leftPaths) {
      movedNames.delete(path);
      notedNames.delete(path);
    }
    const app =
      client === "cli"
        ? await moveNames({
            project: project.path,
            settings,
            packages,
            ourPaths: new Set([
              ...Object.keys(base.texts),
              ...Object.keys(composed.texts),
            ]),
            names: movedNames,
            isDeleted,
            fileFormat,
          })
        : { write: [], notes: [] };
    const stylesheet = await planStylesheet({
      project,
      config,
      version,
      removedStyles,
      fileFormat,
      otherStyles: [...leftPaths].filter((path) => path.endsWith(".css")),
    });
    if (!stylesheet.ok) return stylesheet;
    const newConfig = await planConfig(
      project,
      {
        ...config,
        version: next.version,
        endings: settings.endings,
        components: version.components,
        whole: changes.value.whole,
      },
      fileFormat,
    );
    const changed = [
      ...write,
      ...app.write,
      stylesheet.value,
      newConfig,
    ].filter(({ text, before }) => text !== before);
    const goneNames = others.filter((name) => !isLocked(name));
    return {
      ok: true,
      value: {
        write: changed,
        remove,
        kept: editedPaths,
        conflicts,
        inWay: taken,
        manifest: version.manifest,
        notes: [
          ...goneNames.map((name) => {
            const path = getCodePath(name);
            // Code that moved has notes of its own, one for each name.
            const importer = leftNames.includes(name)
              ? importers.get(path)
              : undefined;
            const hint = leftPaths.has(path)
              ? `Its code stays as it is, because ${importer} seems to import it.`
              : `${importer} seems to import it, so change that code.`;
            const message = `The new version has no ui/${name}.`;
            return {
              code: "GONE",
              message: importer ? `${message} ${hint}` : message,
            } as const;
          }),
          ...getLeftNote(lockedNames),
          ...getMovedNotes(notedNames),
          ...app.notes,
          ...getGoneNotes(
            base,
            composed,
            next.manifest.gone,
            movedNames,
          ).filter(({ path }) => !path || !leftPaths.has(path)),
          ...getUnusedNotes(changes.value),
          ...goneHelpers.map(
            ({ name, path }) =>
              ({
                code: "GONE",
                path,
                message: `The new version does not have ${name} from ${path}. Yours is still there, because you changed it.`,
              }) as const,
          ),
          ...formatPaths.map(
            (path) =>
              ({
                code: "FORMAT",
                path,
                message: `${path} had another format than ours, and this project has no formatter that we know, so its new text has our format.`,
              }) as const,
          ),
        ],
      },
    };
  } catch (error) {
    if (error instanceof ComposeError) {
      return getMissingFailure(error.components, current.manifest);
    }
    if (error instanceof CodeError) return getCodeFailure(error);
    throw error;
  }
}
