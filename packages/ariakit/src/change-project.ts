import { isUtf8 } from "node:buffer";
import {
  existsSync,
  mkdirSync,
  readlinkSync,
  rmdirSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Failure } from "./api.ts";
import { CONFIG_FILE } from "./config.ts";
import { catchFileFailure, getFileFailure } from "./file-failure.ts";
import {
  checkFileAccess,
  checkFolderAccess,
  createFile,
  getFolders,
  getPathInfo,
  getRepositoryFolders,
  getTarget,
  isInside,
  lockFiles,
  prepareFile,
  readBytes,
  readTextFile,
  removeFile,
} from "./files.ts";
import type { PreparedFile } from "./files.ts";
import { acquireLock } from "./lock.ts";
import type { AcquireLockOptions } from "./lock.ts";
import { readProject } from "./project.ts";
import type { ChangeProject, Plan, Result } from "./protocol.ts";

const LOCK_FILE = ".ariakit.lock";

/** Another call can install packages, which takes a while. */
const TERMINAL_TIMEOUT = 5 * 60 * 1000;

const TIMEOUT = 10_000;

/**
 * What an install can change, without the packages themselves, such as
 * `node_modules` and the cache of Yarn.
 */
const packageFiles = [
  "package.json",
  ...Object.keys(lockFiles),
  ".pnp.cjs",
  ".pnp.loader.mjs",
];

/** What is at a path. */
function readState(path: string) {
  const isLink = getPathInfo(path)?.isSymbolicLink();
  return {
    /** Null without a file. */
    bytes: readBytes(path),
    /** For a link, the one of its target. */
    mode: existsSync(path) ? statSync(path).mode : undefined,
    /** What the link has as its target, if it is one. */
    link: isLink ? readlinkSync(path) : undefined,
  };
}

type FileState = ReturnType<typeof readState>;

function hasState(path: string, state: FileState) {
  try {
    return isDeepStrictEqual(readState(path), state);
  } catch {
    // Nobody can read it any more.
    return false;
  }
}

/** How a path was before, with copies to put it back. */
interface SavedFile {
  state: FileState;
  /** The path of the file itself, which is another one for a link. */
  target: string;
  /** Undefined when the path is no link. */
  link?: PreparedFile;
  /** For a link, the copy of its target. */
  file?: PreparedFile;
}

function restoreFile(path: string, { state, target, link, file }: SavedFile) {
  if (hasState(path, state)) return;
  const steps = [
    () => {
      // Not only without copies, because making a copy can fail.
      if (state.bytes || state.link != null) return;
      removeFile(path);
    },
    // A path that was no link can be one now, and then this replaces it too.
    () => link?.replace(),
    () => file?.replace(),
    () => {
      // Nobody can replace a file that is mounted alone into a container, but a
      // package manager can write into it. When this fails too, the copy stays.
      if (!file || !state.bytes) return;
      if (!existsSync(file.path)) return;
      // A link in its place leads to a file of somebody else.
      if (!getPathInfo(target)?.isFile()) return;
      writeFileSync(target, state.bytes);
    },
  ];
  for (const step of steps) {
    try {
      step();
    } catch {
      // `putBack` looks at the path again. The next step can work anyway.
    }
  }
}

/**
 * Changes files, and can put them back. All that needs space on the disk comes
 * first: a copy of each old file, and the new files. The rest only renames or
 * removes files, so a full disk cannot stop it in the middle.
 */
function startChange(project: string) {
  const saved = new Map<string, SavedFile>();
  const newFolders: string[] = [];
  const newFiles: PreparedFile[] = [];

  /** Makes the copies of a path. */
  const save = (path: string) => {
    if (saved.has(path)) return;
    const state = readState(path);
    const { bytes, mode, link } = state;
    const target = getTarget(path);
    const file: SavedFile = { state, target };
    // The copy of the link must go away too when the other one cannot be made.
    saved.set(path, file);
    if (link != null) {
      file.link = prepareFile(path, (newPath) => symlinkSync(link, newPath));
    }
    if (bytes) {
      file.file = prepareFile(target, (newPath) =>
        createFile(newPath, bytes, mode),
      );
    }
  };

  return {
    save,
    /**
     * Makes a new file, and returns a function that puts it in its place. The
     * path must be saved before.
     */
    write(path: string, text: string) {
      const target = join(project, path);
      const folder = dirname(target);
      // A full disk can stop this after the first folder.
      newFolders.push(
        ...getFolders(folder).filter((path) => !existsSync(path)),
      );
      mkdirSync(folder, { recursive: true });
      const mode = saved.get(target)?.state.mode;
      const file = prepareFile(getTarget(target), (newPath) =>
        createFile(newPath, text, mode),
      );
      newFiles.push(file);
      return file.replace;
    },
    /**
     * Puts all files back. When this fails, the result has the reason of the
     * change, and names the files and the copies with their old texts.
     */
    putBack(reason = "Something went wrong."): Failure | undefined {
      for (const [path, file] of saved) {
        restoreFile(path, file);
      }
      // Some of them are in the new folders.
      for (const file of newFiles) {
        file[Symbol.dispose]();
      }
      // The inner ones have the longer paths.
      for (const folder of newFolders.sort((a, b) => b.length - a.length)) {
        try {
          rmdirSync(folder);
        } catch {
          // Somebody else put a file into it.
        }
      }
      const broken = [...saved]
        .filter(([path, { state }]) => !hasState(path, state))
        .map(([path, savedFile]) => {
          const copy = savedFile.file?.path;
          if (!copy || !existsSync(copy)) return path;
          // Nothing else has the old text now, so the copy stays.
          savedFile.file = undefined;
          return `${path} (its old text is in ${copy})`;
        });
      if (!broken.length) return;
      const message = `${reason} These files could not be put back: ${broken.join(", ")}.`;
      return { ok: false, code: "WRITE", message };
    },
    /** Removes the copies and the new files that are left. */
    [Symbol.dispose]() {
      const copies = [...saved.values()].flatMap(({ link, file }) => [
        link,
        file,
      ]);
      for (const file of [...newFiles, ...copies]) {
        file?.[Symbol.dispose]();
      }
    },
  };
}

/**
 * Finds a reason not to start. An install takes a while, and a person can edit
 * a file or replace a folder meanwhile, so each write needs this directly
 * before it.
 */
export function checkPlan({
  project,
  write,
  remove,
}: Plan): Failure | undefined {
  for (const { path, before } of [...write, ...remove]) {
    if (!isInside(project, path)) {
      const message = `${path} leads out of the project, so nothing was written.`;
      return { ok: false, code: "CONFIG", message };
    }
    if (readTextFile(join(project, path)) !== before) {
      const message = `${path} changed in the meantime, so nothing was written.`;
      return { ok: false, code: "CHANGED", message };
    }
  }
  for (const { path, before } of write) {
    checkFileAccess(join(project, path));
    if (before == null) continue;
    // The plan has a text, and some characters are lost in it already.
    if (!isUtf8(readBytes(join(project, path)) ?? Buffer.of())) {
      const message = `${path} is not in UTF-8, so nothing was written. Save it in UTF-8 first.`;
      return { ok: false, code: "WRITE", message };
    }
  }
  for (const { path } of remove) {
    checkFolderAccess(dirname(join(project, path)));
  }
  return;
}

/** Rejects when the signal aborts, also while something else does not end. */
async function runUntilAbort<T>(
  run: () => Promise<T>,
  signal: AbortSignal | undefined,
) {
  if (!signal) return run();
  signal.throwIfAborted();
  const { promise: aborted, reject } = Promise.withResolvers<never>();
  const onAbort = () => reject(signal.reason);
  signal.addEventListener("abort", onAbort);
  try {
    const result = await Promise.race([run(), aborted]);
    // It can end at the same time as the signal aborts, and then it wins.
    signal.throwIfAborted();
    return result;
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

interface ApplyPlanParams extends Pick<
  Parameters<ChangeProject>[0],
  "install" | "signal"
> {
  plan: Plan;
  change: ReturnType<typeof startChange>;
}

/** Returns what went wrong. Then some files can be changed already. */
async function applyPlan({
  plan,
  change,
  install,
  signal,
}: ApplyPlanParams): Promise<Failure | undefined> {
  const { project, write, remove } = plan;
  const failure = checkPlan(plan);
  if (failure) return failure;
  if (plan.install && install) {
    for (const folder of getRepositoryFolders(project)) {
      for (const name of packageFiles) {
        change.save(join(folder, name));
      }
    }
    // The signal ends the install too. Only then can the files go back, because
    // a package manager that still runs would change them again.
    const isInstalled = await install(plan.install);
    signal?.throwIfAborted();
    if (!isInstalled) {
      const message = `${plan.install.manager} could not install the packages, so nothing was written. One reason can be a setting that refuses new versions of packages.`;
      return { ok: false, code: "INSTALL", message };
    }
    const newFailure = checkPlan(plan);
    if (newFailure) return newFailure;
  }
  // No signal can stop the rest in the middle, because nothing here waits. The
  // new files are the first ones, because the others use them.
  for (const { path } of [...write, ...remove]) {
    change.save(join(project, path));
  }
  const settings = write.filter(({ path }) => path === CONFIG_FILE);
  const others = write.filter(({ path }) => path !== CONFIG_FILE);
  const newFiles = others.filter(({ before }) => before == null);
  const oldFiles = others.filter(({ before }) => before != null);
  const prepareWrite = ({ path, text }: Plan["write"][number]) =>
    change.write(path, text);
  const prepareRemove = ({ path }: Plan["remove"][number]) => {
    return () => removeFile(join(project, path));
  };
  const steps = [
    ...[...newFiles, ...oldFiles].map(prepareWrite),
    ...remove.map(prepareRemove),
    ...settings.map(prepareWrite),
  ];
  for (const step of steps) {
    step();
  }
  return;
}

/** Runs something with the locks of all folders, or returns `BUSY`. */
async function runWithLocks<T>(
  folders: string[],
  options: AcquireLockOptions,
  run: () => Promise<Result<T>>,
): Promise<Result<T>> {
  const [folder, ...others] = folders;
  if (folder == null) return run();
  await using lock = await acquireLock(join(folder, LOCK_FILE), options);
  if (!lock) {
    const message = "Another program changes this project right now.";
    return { ok: false, code: "BUSY", message };
  }
  // Without `await`, the lock would be free before the end.
  return await runWithLocks(others, options, run);
}

async function runChange({
  plan: makePlan,
  install,
  signal,
}: Omit<Parameters<ChangeProject>[0], "project">): ReturnType<ChangeProject> {
  const result = await runUntilAbort(makePlan, signal);
  if (!result.ok) return result;
  const { value: plan, notice } = result;
  using change = startChange(plan.project);
  try {
    const failure = await applyPlan({ plan, change, install, signal });
    if (!failure) return result;
    return { ...(change.putBack(failure.message) ?? failure), notice };
  } catch (error) {
    const fileFailure = getFileFailure(error);
    const failure = change.putBack(fileFailure?.message);
    if (failure) return { ...failure, notice };
    // The install can end with an error of its own because of the signal.
    signal?.throwIfAborted();
    if (!fileFailure) throw error;
    return { ...fileFailure, notice };
  }
}

/**
 * Makes a plan and writes it, all or nothing.
 *
 * With `install`, it also holds a lock at the root of the repository. Two
 * projects of a monorepo share the lock file of the package manager there, and
 * a failed install puts it back.
 */
export function changeProject({
  project,
  ...params
}: Parameters<ChangeProject>[0]): ReturnType<ChangeProject> {
  const { install, signal } = params;
  return catchFileFailure(async () => {
    if (!existsSync(join(project, "package.json"))) {
      const result = readProject(project);
      // Else the first error would be about the lock.
      if (!result.ok) return result;
    }
    const [folder = project, ...outerFolders] = getRepositoryFolders(project);
    const root = install && outerFolders.at(-1);
    // Each call takes the outer one first, so two calls never wait for each
    // other at the same time.
    const folders = root ? [root, folder] : [folder];
    const timeout = install ? TERMINAL_TIMEOUT : TIMEOUT;
    return runWithLocks(folders, { timeout, signal }, () => runChange(params));
  });
}
