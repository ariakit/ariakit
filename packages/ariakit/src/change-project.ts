import {
  chmodSync,
  existsSync,
  mkdirSync,
  readlinkSync,
  rmSync,
  rmdirSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { Failure } from "./api.ts";
import { CONFIG_FILE } from "./config.ts";
import { catchFileFailure, getFileFailure } from "./file-failure.ts";
import {
  checkFileAccess,
  checkFolderAccess,
  getFolders,
  getPathInfo,
  getRepositoryFolders,
  isInside,
  lockFiles,
  readBytes,
  readTextFile,
} from "./files.ts";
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

/** How a file was before. */
interface SavedFile {
  /** Null when there was no file. */
  bytes: Buffer | null;
  /** For a link, the one of its target. */
  mode?: number;
  /** The target when the file is a link. */
  link?: string;
}

/** The target of a link, or undefined for everything else. */
function getLink(path: string) {
  return getPathInfo(path)?.isSymbolicLink() ? readlinkSync(path) : undefined;
}

function getMode(path: string) {
  return existsSync(path) ? statSync(path).mode : undefined;
}

function saveFile(path: string): SavedFile {
  return {
    bytes: readBytes(path),
    mode: getMode(path),
    link: getLink(path),
  };
}

/** Returns whether the file is as before. */
function restoreFile(path: string, { bytes, mode, link }: SavedFile) {
  try {
    if (getLink(path) !== link) {
      rmSync(path, { force: true });
      if (link != null) {
        symlinkSync(link, path);
      }
    }
  } catch {
    // On Windows, a link needs special rights. The text can go back anyway.
  }
  const currentLink = getLink(path);
  // The text would go through a wrong link into a file of somebody else.
  if (currentLink != null && currentLink !== link) return false;
  try {
    if (bytes && !readBytes(path)?.equals(bytes)) {
      writeFileSync(path, bytes);
    }
    if (!bytes && link == null) {
      rmSync(path, { force: true });
    }
    if (mode != null && getMode(path) !== mode) {
      chmodSync(path, mode & 0o7777);
    }
  } catch {
    // The file can be as before anyway.
  }
  if (currentLink !== link) return false;
  if (getMode(path) !== mode) return false;
  try {
    const current = readBytes(path);
    return bytes ? !!current?.equals(bytes) : !current;
  } catch {
    return false;
  }
}

/** Writes and removes files, and remembers how they were before. */
function startChange(project: string) {
  const saved = new Map<string, SavedFile>();
  const newFolders: string[] = [];

  const save = (path: string) => {
    if (saved.has(path)) return;
    saved.set(path, saveFile(path));
  };

  return {
    save,
    write(path: string, text: string) {
      const target = join(project, path);
      save(target);
      const folder = dirname(target);
      const first = mkdirSync(folder, { recursive: true });
      if (first) {
        const folders = getFolders(folder);
        newFolders.push(...folders.slice(0, folders.indexOf(first) + 1));
      }
      writeFileSync(target, text);
    },
    remove(path: string) {
      const target = join(project, path);
      save(target);
      rmSync(target, { force: true });
    },
    /** Puts all files back. When this fails, the result names the files. */
    putBack(error?: unknown): Failure | undefined {
      const files = [...saved];
      const isNew = ([, { bytes }]: (typeof files)[number]) => !bytes;
      // First the new ones, so that a full disk has space for the others.
      const sorted = [
        ...files.filter((file) => isNew(file)),
        ...files.filter((file) => !isNew(file)),
      ];
      const broken = sorted.filter(([path, file]) => !restoreFile(path, file));
      // The inner ones have the longer paths.
      for (const folder of newFolders.sort((a, b) => b.length - a.length)) {
        try {
          rmdirSync(folder);
        } catch {
          // Somebody else put a file into it.
        }
      }
      if (!broken.length) return;
      const paths = broken.map(([path]) => path).join(", ");
      const reason = getFileFailure(error)?.message ?? "Something went wrong.";
      const message = `${reason} These files could not be put back: ${paths}.`;
      return { ok: false, code: "WRITE", message };
    },
  };
}

/**
 * Finds a reason not to start. An install takes a while, and a person can edit
 * a file or replace a folder meanwhile, so each write needs this directly
 * before it.
 */
function checkPlan({ project, write, remove }: Plan): Failure | undefined {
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
  for (const { path } of write) {
    checkFileAccess(join(project, path));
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
      const message = `${plan.install.manager} could not install the packages, so nothing was written.`;
      return { ok: false, code: "INSTALL", message };
    }
    const newFailure = checkPlan(plan);
    if (newFailure) return newFailure;
  }
  // No signal can stop this in the middle, because nothing here waits. The new
  // files are the first ones, because the others use them.
  const settings = write.filter(({ path }) => path === CONFIG_FILE);
  const others = write.filter(({ path }) => path !== CONFIG_FILE);
  const newFiles = others.filter(({ before }) => before == null);
  const oldFiles = others.filter(({ before }) => before != null);
  for (const { path, text } of [...newFiles, ...oldFiles]) {
    change.write(path, text);
  }
  for (const { path } of remove) {
    change.remove(path);
  }
  for (const { path, text } of settings) {
    change.write(path, text);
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
  const change = startChange(plan.project);
  try {
    const failure = await applyPlan({ plan, change, install, signal });
    if (!failure) return result;
    return { ...(change.putBack() ?? failure), notice };
  } catch (error) {
    const failure = change.putBack(error);
    if (failure) return { ...failure, notice };
    // The install can end with an error of its own because of the signal.
    signal?.throwIfAborted();
    const fileFailure = getFileFailure(error);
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
