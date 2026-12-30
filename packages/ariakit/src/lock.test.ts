import { spawn } from "node:child_process";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import * as promises from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { expect, test, vi } from "vitest";
import { acquireLock } from "./lock.ts";
import { createFolder } from "./test-utils/project.ts";

// The program works as it does, but a test can wait for one of its writes.
vi.mock("node:fs/promises", { spy: true });

// To be sure that a holder ended, a call needs some seconds. These tests run at
// the same time.
const slowOptions = { concurrent: true, timeout: 20_000 };

/** Long enough to take over the lock of a holder that ended. */
const timeout = 10_000;

const lockModule = new URL("lock.ts", import.meta.url).href;

/** Makes a file look as if nobody changed it for some seconds. */
function setAge(path: string, seconds: number) {
  const time = new Date(Date.now() - seconds * 1000);
  utimesSync(path, time, time);
}

function getAge(path: string) {
  return (Date.now() - statSync(path).mtimeMs) / 1000;
}

/** Starts a process that takes the lock and keeps it. */
async function startHolder(path: string) {
  const code = `
    const { acquireLock } = await import(${JSON.stringify(lockModule)});
    await acquireLock(${JSON.stringify(path)}, { timeout: 0 });
    console.log("ready");
    setTimeout(() => {}, 60_000);
  `;
  const args = ["--input-type=module", "--eval", code];
  const child = spawn(process.execPath, args, {
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((resolve) => child.stdout.once("data", resolve));
  return {
    async stop() {
      const end = new Promise((resolve) => child.once("exit", resolve));
      child.kill("SIGKILL");
      await end;
    },
    async [Symbol.asyncDispose]() {
      if (child.exitCode == null && child.signalCode == null) await this.stop();
    },
  };
}

test("only one call at a time has the lock", async () => {
  using folder = createFolder();
  const path = join(folder.path, "lock");
  let active = 0;
  let calls = 0;
  const run = async () => {
    await using lock = await acquireLock(path, { timeout: 10_000 });
    expect(lock).not.toBeNull();
    active++;
    calls++;
    expect(active).toBe(1);
    await wait(5);
    active--;
  };
  await Promise.all(Array.from({ length: 10 }, run));
  expect(calls).toBe(10);
  expect(readdirSync(folder.path)).toEqual([]);
});

test(
  "waits for another process, and takes over when it ended",
  slowOptions,
  async () => {
    using folder = createFolder();
    const path = join(folder.path, "lock");
    await using holder = await startHolder(path);
    expect(await acquireLock(path, { timeout: 200 })).toBeNull();
    await holder.stop();
    // The process had no chance to remove its file.
    expect(existsSync(path)).toBe(true);
    // In a sandbox, a missing process can still work.
    expect(await acquireLock(path, { timeout: 0 })).toBeNull();
    await using lock = await acquireLock(path, { timeout });
    expect(lock).not.toBeNull();
  },
);

test(
  "many calls take over a lock, but only one at a time",
  slowOptions,
  async () => {
    using folder = createFolder();
    const path = join(folder.path, "lock");
    const holder = await startHolder(path);
    await holder.stop();
    let active = 0;
    const run = async () => {
      await using lock = await acquireLock(path, { timeout });
      expect(lock).not.toBeNull();
      expect(++active).toBe(1);
      await wait(5);
      active--;
    };
    await Promise.all(Array.from({ length: 10 }, run));
    expect(readdirSync(folder.path)).toEqual([]);
  },
);

test.each([
  ["past", 3600],
  ["future", -3600],
])(
  "a holder with a clock in the %s keeps its lock until it ends",
  slowOptions,
  async (_, seconds) => {
    using folder = createFolder();
    const path = join(folder.path, "lock");
    writeFileSync(path, "");
    setAge(path, seconds);
    // Such as another computer with the same home folder.
    const timer = setInterval(() => setAge(path, seconds), 1_000);
    try {
      expect(await acquireLock(path, { timeout: 8_000 })).toBeNull();
    } finally {
      clearInterval(timer);
    }
    await using lock = await acquireLock(path, { timeout });
    expect(lock).not.toBeNull();
  },
);

test("a holder that still works keeps its lock", slowOptions, async () => {
  using folder = createFolder();
  const path = join(folder.path, "lock");
  await using _lock = await acquireLock(path, { timeout: 0 });
  const text = readFileSync(path, "utf8");
  // So it looks when the computer was asleep. The holder needs some time for
  // its next refresh.
  setAge(path, 60);
  expect(await acquireLock(path, { timeout: 8_000 })).toBeNull();
  expect(readFileSync(path, "utf8")).toBe(text);
  expect(getAge(path)).toBeLessThan(10);
});

test("a lock that somebody else has now stays", async () => {
  using folder = createFolder();
  const path = join(folder.path, "lock");
  {
    await using _lock = await acquireLock(path, { timeout: 0 });
    writeFileSync(path, "other");
  }
  expect(readFileSync(path, "utf8")).toBe("other");
});

test("only one call at a time removes an old lock", slowOptions, async () => {
  using folder = createFolder();
  const path = join(folder.path, "lock");
  writeFileSync(path, "old");
  // Another call removes it now, or it ended while it did.
  const guard = `${path}.remove`;
  writeFileSync(guard, "");
  expect(await acquireLock(path, { timeout: 8_000 })).toBeNull();
  expect(readFileSync(path, "utf8")).toBe("old");
  setAge(guard, 60);
  await using lock = await acquireLock(path, { timeout });
  expect(lock).not.toBeNull();
});

test(
  "a slower call does not remove the lock of a faster one",
  slowOptions,
  async () => {
    using folder = createFolder();
    const path = join(folder.path, "lock");
    writeFileSync(path, "old");
    setAge(path, 60);
    const { writeFile } =
      await vi.importActual<typeof promises>("node:fs/promises");
    using _spy = vi
      .spyOn(promises, "writeFile")
      .mockImplementation(async (file, ...args) => {
        // Between the two looks of the slower one.
        if (file === `${path}.remove`) {
          writeFileSync(path, "new");
        }
        return writeFile(file, ...args);
      });
    expect(await acquireLock(path, { timeout: 8_000 })).toBeNull();
    expect(readFileSync(path, "utf8")).toBe("new");
  },
);

test("stops to wait when the signal aborts", async () => {
  using folder = createFolder();
  const path = join(folder.path, "lock");
  await using _lock = await acquireLock(path, { timeout: 0 });
  const controller = new AbortController();
  const { signal } = controller;
  const promise = acquireLock(path, { timeout: 60_000, signal });
  const reason = new Error("Stopped");
  controller.abort(reason);
  await expect(promise).rejects.toBe(reason);
  expect(existsSync(path)).toBe(true);
});

/** Runs something directly after the program created its next file. */
async function runAfterCreate(run: () => void) {
  const { writeFile } =
    await vi.importActual<typeof promises>("node:fs/promises");
  vi.mocked(promises.writeFile).mockImplementationOnce(async (...args) => {
    try {
      await writeFile(...args);
    } finally {
      run();
    }
  });
}

test("gives no lock when the signal aborts while it takes one", async () => {
  using folder = createFolder();
  const path = join(folder.path, "lock");
  const reason = new Error("Stopped");
  const acquire = async () => {
    const controller = new AbortController();
    await runAfterCreate(() => controller.abort(reason));
    return acquireLock(path, { timeout: 0, signal: controller.signal });
  };
  await expect(acquire()).rejects.toBe(reason);
  expect(readdirSync(folder.path)).toEqual([]);
  // Now another one has it, and there is no time to wait.
  await using _lock = await acquireLock(path, { timeout: 0 });
  await expect(acquire()).rejects.toBe(reason);
  expect(readdirSync(folder.path)).toEqual(["lock"]);
});

test("a full disk leaves no lock behind", async () => {
  using folder = createFolder();
  const path = join(folder.path, "lock");
  // The new file needs no space, but its text does.
  const error = Object.assign(new Error("ENOSPC: no space left on device"), {
    code: "ENOSPC",
    syscall: "write",
  });
  await runAfterCreate(() => {
    throw error;
  });
  const promise = acquireLock(path, { timeout: 0 });
  await expect(promise).rejects.toMatchObject({ code: "ENOSPC", path });
  expect(readdirSync(folder.path)).toEqual([]);
});
