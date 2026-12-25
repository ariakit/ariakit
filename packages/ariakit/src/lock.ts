import { randomUUID } from "node:crypto";
import { utimesSync } from "node:fs";
import { readFile, rm, stat, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";

/** How often the holder of a lock shows that it still works. */
const REFRESH_INTERVAL = 2_000;

/** An older guard is from a call that ended while it removed a lock. */
const MAX_GUARD_AGE = 15_000;

const RETRY_INTERVAL = 50;

/**
 * How often in a row a waiting call must see the same time of the last refresh.
 * Then the holder ended, and the lock is free. It counts the looks and not the
 * time, because a clock can be wrong, and some go on while the computer is
 * asleep. An id of the process proves nothing: in the sandbox of an agent, a
 * process has another one.
 */
const MAX_SAME_LOOKS = (3 * REFRESH_INTERVAL) / RETRY_INTERVAL;

export interface AcquireLockOptions {
  /** How long to wait for another holder, in milliseconds. */
  timeout: number;
  signal?: AbortSignal;
}

/** A function for each lock of this process that shows that it still works. */
const refreshes = new Set<() => void>();

/**
 * Refreshes all locks of this process. Work without a promise stops the timer
 * that does it, so it must call this at least every few seconds.
 */
export function refreshLocks() {
  for (const refresh of refreshes) {
    refresh();
  }
}

function hasCode(error: unknown, code: string) {
  return error instanceof Error && "code" in error && error.code === code;
}

/** Creates a file that must not exist. Only one process can do it. */
async function createFile(path: string, text: string) {
  try {
    await writeFile(path, text, { flag: "wx", mode: 0o600 });
    return true;
  } catch (error) {
    if (hasCode(error, "EEXIST")) return false;
    if (!(error instanceof Error)) throw error;
    if ("syscall" in error && error.syscall !== "open") {
      // On a full disk, only the write fails, and then the file is there.
      await rm(path, { force: true }).catch(() => {});
      // The error is about an open file, so Node.js does not name it.
      Object.assign(error, { path });
    }
    throw error;
  }
}

/** The time of the last refresh, or undefined when there is no file. */
async function getTime(path: string) {
  try {
    const { mtimeMs } = await stat(path);
    return mtimeMs;
  } catch {
    return;
  }
}

function isOlder(time: number, age: number) {
  // After a clock correction, the time can be in the future.
  return Math.abs(Date.now() - time) > age;
}

/**
 * Removes the lock with this time, and returns whether it did. Two processes
 * can see it at the same moment, and the slower one must not remove the new
 * lock of the faster one. So only one process at a time looks again and removes
 * it.
 */
async function removeLock(path: string, lastTime: number) {
  const guard = `${path}.remove`;
  if (!(await createFile(guard, ""))) {
    const guardTime = await getTime(guard);
    if (guardTime != null && isOlder(guardTime, MAX_GUARD_AGE)) {
      await rm(guard, { force: true });
    }
    return false;
  }
  try {
    if ((await getTime(path)) !== lastTime) return false;
    await rm(path, { force: true });
    return true;
  } finally {
    await rm(guard, { force: true });
  }
}

/**
 * Makes sure that only one call at a time works on something, also between two
 * processes. Waits while another one holds the lock, and returns null when that
 * takes longer than `timeout`. The lock of a process that ended is free after
 * some seconds. So a holder that blocks its process for that long must call
 * `refreshLocks` meanwhile. When the signal aborts, the promise rejects with
 * its reason.
 */
export async function acquireLock(
  path: string,
  { timeout, signal }: AcquireLockOptions,
): Promise<AsyncDisposable | null> {
  const id = randomUUID();
  const end = performance.now() + timeout;
  let lastTime: number | undefined;
  let sameLooks = 0;
  while (true) {
    signal?.throwIfAborted();
    if (await createFile(path, id)) break;
    const time = await getTime(path);
    sameLooks = time === lastTime ? sameLooks + 1 : 0;
    lastTime = time;
    if (time != null && sameLooks >= MAX_SAME_LOOKS) {
      if (await removeLock(path, time)) continue;
    }
    if (performance.now() >= end) {
      signal?.throwIfAborted();
      return null;
    }
    await wait(RETRY_INTERVAL);
  }
  const refresh = () => {
    const now = new Date();
    try {
      utimesSync(path, now, now);
    } catch {
      // The lock can be gone when the computer was asleep.
    }
  };
  const timer = setInterval(refresh, REFRESH_INTERVAL);
  timer.unref();
  refreshes.add(refresh);
  const lock = {
    async [Symbol.asyncDispose]() {
      clearInterval(timer);
      refreshes.delete(refresh);
      const holder = await readFile(path, "utf8").catch(() => null);
      if (holder !== id) return;
      // Such as a virus scanner on Windows that reads the file right now. The
      // work is done, and nobody refreshes this lock any more, so it is free
      // after some seconds.
      await rm(path, { force: true }).catch(() => {});
    },
  };
  // It can abort while this call creates the file.
  if (signal?.aborted) {
    await lock[Symbol.asyncDispose]();
    throw signal.reason;
  }
  return lock;
}
