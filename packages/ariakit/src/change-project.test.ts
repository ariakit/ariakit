import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { expect, test, vi } from "vitest";
import { changeProject } from "./change-project.ts";
import { acquireLock } from "./lock.ts";
import type { Plan, Result } from "./protocol.ts";
import { createFolder, readAll } from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";

// These work as they do, but a test can see their calls.
vi.mock("node:fs", { spy: true });
vi.mock("node:fs/promises", { spy: true });
vi.mock("./lock.ts", { spy: true });

// A folder has no such setting on Windows, and root can write everywhere.
const canLockFolder = process.platform !== "win32" && process.getuid?.() !== 0;

/**
 * A project with one file that changes, one that goes away, and a lock file.
 */
function createTestProject() {
  const folder = createFolder();
  folder.write("package.json", "{}\n");
  folder.write("package-lock.json", '{ "lockfileVersion": 3 }\n');
  folder.write("src/index.css", "a {}\n");
  folder.write("src/old.tsx", "old\n");
  return folder;
}

function createPlan(folder: TestFolder, changes: Partial<Plan> = {}): Plan {
  return {
    project: folder.path,
    items: [],
    from: null,
    to: "2026-12-15",
    css: "src/index.css",
    folders: { examples: "", components: "", styles: "", utils: "" },
    write: [
      { path: "ariakit.json", text: "{}", before: null },
      { path: "src/index.css", text: "b {}\n", before: "a {}\n" },
      { path: "src/ui/utils/new.ts", text: "new\n", before: null },
    ],
    remove: [{ path: "src/old.tsx", before: "old\n" }],
    kept: [],
    conflicts: [],
    packages: { missing: {}, tooOld: {} },
    install: { manager: "npm", commands: ['npm install "a@^1"'] },
    notes: [],
    ...changes,
  };
}

function toResult(value: Plan): Result<Plan> {
  return { ok: true, value, notice: "Hello" };
}

/** What a package manager changes. */
function changePackages(folder: TestFolder) {
  folder.write("package.json", '{ "dependencies": { "a": "^1" } }\n');
  folder.write("package-lock.json", "{}\n");
  folder.write("pnpm-lock.yaml", "");
}

test("installs, and then writes all files", async () => {
  using folder = createTestProject();
  const before = readAll(folder);
  const result = toResult(createPlan(folder));
  const value = await changeProject({
    project: folder.path,
    plan: async () => result,
    async install(command) {
      expect(command.commands).toEqual(['npm install "a@^1"']);
      const { ".ariakit.lock": lock, ...files } = readAll(folder);
      expect(lock).toBeTruthy();
      expect(files).toEqual(before);
      changePackages(folder);
      return true;
    },
  });
  expect(value).toBe(result);
  expect(readAll(folder)).toEqual({
    "ariakit.json": "{}",
    "package.json": '{ "dependencies": { "a": "^1" } }\n',
    "package-lock.json": "{}\n",
    "pnpm-lock.yaml": "",
    "src/index.css": "b {}\n",
    "src/ui/utils/new.ts": "new\n",
  });
});

test("writes the files without an install too", async () => {
  using folder = createTestProject();
  const plan = async () => toResult(createPlan(folder));
  await changeProject({ project: folder.path, plan });
  expect(folder.read("ariakit.json")).toBe("{}");
  expect(folder.read("package.json")).toBe("{}\n");
});

test("a lock that stays is no error after the last file", async () => {
  using folder = createTestProject();
  const result = toResult(createPlan(folder));
  // Such as when a virus scanner reads the file.
  vi.mocked(rm).mockRejectedValueOnce(new Error("EBUSY"));
  const plan = async () => result;
  expect(await changeProject({ project: folder.path, plan })).toBe(result);
  expect(folder.read("ariakit.json")).toBe("{}");
  expect(existsSync(join(folder.path, ".ariakit.lock"))).toBe(true);
});

test("writes ariakit.json at the end", async () => {
  using folder = createTestProject();
  const plan = createPlan(folder);
  const paths = plan.write.map(({ path }) => join(folder.path, path));
  vi.mocked(writeFileSync).mockClear();
  await changeProject({
    project: folder.path,
    plan: async () => toResult(plan),
  });
  const written = vi.mocked(writeFileSync).mock.calls.map(([path]) => path);
  expect(written).toHaveLength(paths.length);
  expect(new Set(written)).toEqual(new Set(paths));
  expect(written.at(-1)).toBe(join(folder.path, "ariakit.json"));
});

test("puts all files back when the install fails", async () => {
  using folder = createTestProject();
  const before = readAll(folder);
  const params = {
    project: folder.path,
    plan: async () => toResult(createPlan(folder)),
  };
  const result = await changeProject({
    ...params,
    async install() {
      changePackages(folder);
      return false;
    },
  });
  expect(result).toMatchObject({ ok: false, code: "INSTALL", notice: "Hello" });
  expect(readAll(folder)).toEqual(before);

  const error = new Error("No npm");
  const promise = changeProject({
    ...params,
    async install() {
      changePackages(folder);
      throw error;
    },
  });
  await expect(promise).rejects.toBe(error);
  expect(readAll(folder)).toEqual(before);
});

test("puts all files back when one of them cannot be written", async () => {
  using folder = createTestProject();
  const before = readAll(folder);
  const plan = createPlan(folder);
  // The first one is a file, so there can be no folder for the second one.
  for (const path of ["src/ui/a", "src/ui/a/b.ts"]) {
    plan.write.push({ path, text: "", before: null });
  }
  const promise = changeProject({
    project: folder.path,
    plan: async () => toResult(plan),
    async install() {
      changePackages(folder);
      return true;
    },
  });
  expect(await promise).toEqual({
    ok: false,
    code: "WRITE",
    message: expect.stringMatching(
      /^Cannot read or write .+src.ui.a \([A-Z]+\)\.$/,
    ),
    notice: "Hello",
  });
  expect(readAll(folder)).toEqual(before);
  // The new folders are gone too.
  expect(existsSync(join(folder.path, "src/ui"))).toBe(false);
});

test.each(["package.json/a.ts", "src"])(
  "installs nothing when %s cannot be a file",
  async (path) => {
    using folder = createTestProject();
    const before = readAll(folder);
    const write = [{ path, text: "", before: null }];
    const plan = async () => toResult(createPlan(folder, { write }));
    const install = vi.fn(async () => true);
    const params = { project: folder.path, plan, install };
    expect(await changeProject(params)).toMatchObject({ code: "WRITE" });
    expect(install).not.toHaveBeenCalled();
    expect(readAll(folder)).toEqual(before);
  },
);

// On Windows, a file has no such mode, and a link needs special rights.
test.skipIf(process.platform === "win32")(
  "puts back a link and the mode of a file",
  async () => {
    using folder = createTestProject();
    folder.write("shared.ts", "shared\n");
    const link = join(folder.path, "src/link.ts");
    symlinkSync("../shared.ts", link);
    const old = join(folder.path, "src/old.tsx");
    // Not even its owner can write this file, but a person can remove it.
    chmodSync(old, 0o464);
    const before = readAll(folder);
    const plan = createPlan(folder);
    plan.remove.push({ path: "src/link.ts", before: "shared\n" });
    // The settings are the last file, and here they need a folder.
    const settings = { path: "ariakit.json", text: "", before: null };
    plan.write = [{ ...settings, path: "ariakit.json/a.ts" }, settings];
    const params = { project: folder.path, plan: async () => toResult(plan) };
    expect(await changeProject(params)).toMatchObject({
      code: "WRITE",
      message: `Cannot read or write ${join(folder.path, "ariakit.json")} (EISDIR).`,
    });
    expect(readAll(folder)).toEqual(before);
    expect(readlinkSync(link)).toBe("../shared.ts");
    expect(statSync(old).mode & 0o777).toBe(0o464);
  },
);

test.skipIf(process.platform === "win32")(
  "puts back the mode of a file that the install replaced",
  async () => {
    using folder = createTestProject();
    const text = folder.read("package.json");
    const changed = join(folder.path, "package.json");
    const same = join(folder.path, "package-lock.json");
    chmodSync(changed, 0o640);
    chmodSync(same, 0o640);
    const result = await changeProject({
      project: folder.path,
      plan: async () => toResult(createPlan(folder)),
      async install() {
        folder.write("package.json", "changed\n");
        chmodSync(changed, 0o600);
        chmodSync(same, 0o600);
        return false;
      },
    });
    expect(result).toMatchObject({ code: "INSTALL" });
    expect(folder.read("package.json")).toBe(text);
    expect(statSync(changed).mode & 0o777).toBe(0o640);
    expect(statSync(same).mode & 0o777).toBe(0o640);
  },
);

test.skipIf(process.platform === "win32")(
  "puts back the mode of the file that a link leads to",
  async () => {
    using folder = createTestProject();
    using other = createFolder();
    other.write("a", "a\n");
    const target = join(other.path, "a");
    chmodSync(target, 0o600);
    symlinkSync(target, join(folder.path, "npm-shrinkwrap.json"));
    const result = await changeProject({
      project: folder.path,
      plan: async () => toResult(createPlan(folder)),
      async install() {
        rmSync(target);
        other.write("a", "new\n");
        chmodSync(target, 0o644);
        return false;
      },
    });
    expect(result).toMatchObject({ code: "INSTALL" });
    expect(readAll(other)).toEqual({ a: "a\n" });
    expect(statSync(target).mode & 0o777).toBe(0o600);
  },
);

test.skipIf(process.platform === "win32")(
  "names a file when its mode cannot go back",
  async () => {
    using folder = createTestProject();
    const path = join(folder.path, "package.json");
    const result = await changeProject({
      project: folder.path,
      plan: async () => toResult(createPlan(folder)),
      async install() {
        chmodSync(path, 0o400);
        // Such as when the file belongs to somebody else now.
        vi.mocked(chmodSync).mockImplementationOnce(() => {
          throw new Error("EPERM");
        });
        return false;
      },
    });
    expect(result).toMatchObject({
      code: "WRITE",
      message: `Something went wrong. These files could not be put back: ${path}.`,
    });
  },
);

// The path is nothing, a file, a link to `a`, or a link to `b`.
const states = ["nothing", "file", "a", "b"] as const;

// On Windows, a link needs special rights.
test
  .skipIf(process.platform === "win32")
  .each(states.flatMap((before) => states.map((after) => ({ before, after }))))(
  "puts back what was there before the install ($before to $after)",
  async ({ before, after }) => {
    using folder = createTestProject();
    using other = createFolder();
    const path = join(folder.path, "package-lock.json");
    const setState = (state: (typeof states)[number], text: string) => {
      rmSync(path, { force: true });
      if (state === "nothing") return;
      if (state !== "file") return symlinkSync(join(other.path, state), path);
      folder.write("package-lock.json", text);
      chmodSync(path, text === "before\n" ? 0o640 : 0o600);
    };
    const getState = () => ({
      files: readAll(folder),
      mode: lstatSync(path, { throwIfNoEntry: false })?.mode,
      link: lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()
        ? readlinkSync(path)
        : undefined,
      targets: readAll(other),
      targetModes: ["a", "b"].map((name) => {
        return statSync(join(other.path, name)).mode & 0o777;
      }),
    });
    other.write("a", "a\n");
    other.write("b", "b\n");
    chmodSync(join(other.path, "a"), 0o600);
    chmodSync(join(other.path, "b"), 0o444);
    setState(before, "before\n");
    const expected = getState();
    const result = await changeProject({
      project: folder.path,
      plan: async () => toResult(createPlan(folder)),
      async install() {
        setState(after, "after\n");
        return false;
      },
    });
    expect(result).toMatchObject({ code: "INSTALL" });
    expect(getState()).toEqual(expected);
  },
);

test.runIf(canLockFolder)(
  "writes nothing through a link that it cannot remove",
  async () => {
    using folder = createTestProject();
    using other = createFolder();
    other.write("a", "a\n");
    other.write("b", "b\n");
    const path = join(folder.path, "package-lock.json");
    rmSync(path);
    symlinkSync(join(other.path, "a"), path);
    using _access = {
      [Symbol.dispose]: () => chmodSync(folder.path, 0o700),
    };
    const result = await changeProject({
      project: folder.path,
      plan: async () => toResult(createPlan(folder)),
      async install() {
        rmSync(path);
        symlinkSync(join(other.path, "b"), path);
        chmodSync(folder.path, 0o500);
        return false;
      },
    });
    expect(result).toMatchObject({
      code: "WRITE",
      message: `Something went wrong. These files could not be put back: ${path}.`,
    });
    expect(readAll(other)).toEqual({ a: "a\n", b: "b\n" });
  },
);

test("names a file that it cannot put back", async () => {
  using folder = createTestProject();
  const promise = changeProject({
    project: folder.path,
    plan: async () => toResult(createPlan(folder)),
    async install() {
      changePackages(folder);
      // Here is a folder now, so nobody can write the file.
      rmSync(join(folder.path, "package-lock.json"));
      folder.write("package-lock.json/file", "");
      throw new Error("No npm");
    },
  });
  expect(await promise).toEqual({
    ok: false,
    code: "WRITE",
    message: `Something went wrong. These files could not be put back: ${join(folder.path, "package-lock.json")}.`,
    notice: "Hello",
  });
  // The others are as before.
  expect(folder.read("package.json")).toBe("{}\n");
  expect(existsSync(join(folder.path, "pnpm-lock.yaml"))).toBe(false);
});

test("puts all files back when the signal aborts", async () => {
  using folder = createTestProject();
  const before = readAll(folder);
  const reason = new Error("Stopped");
  for (const step of ["wait", "plan", "end of the plan", "install"]) {
    const controller = new AbortController();
    const abort = () => controller.abort(reason);
    const lock =
      step === "wait"
        ? await acquireLock(join(folder.path, ".ariakit.lock"), { timeout: 0 })
        : null;
    if (step === "wait") {
      setTimeout(abort, 10);
    }
    const promise = changeProject({
      project: folder.path,
      signal: controller.signal,
      async plan() {
        if (step === "plan") {
          abort();
          // Such as a request without an answer.
          await wait(60_000, undefined, { ref: false });
        }
        if (step === "end of the plan") {
          abort();
        }
        return toResult(createPlan(folder));
      },
      install:
        step === "install"
          ? async () => {
              changePackages(folder);
              abort();
              return true;
            }
          : undefined,
    });
    await expect(promise, step).rejects.toBe(reason);
    await lock?.[Symbol.asyncDispose]();
    expect(readAll(folder), step).toEqual(before);
  }
});

test("rejects with the reason of the signal when the install does not", async () => {
  using folder = createTestProject();
  const before = readAll(folder);
  const controller = new AbortController();
  const reason = new Error("Stopped");
  const promise = changeProject({
    project: folder.path,
    plan: async () => toResult(createPlan(folder)),
    signal: controller.signal,
    async install() {
      changePackages(folder);
      controller.abort(reason);
      throw new Error("npm ended with SIGINT");
    },
  });
  await expect(promise).rejects.toBe(reason);
  expect(readAll(folder)).toEqual(before);
});

test.skipIf(process.platform === "win32")(
  "puts back the text of a link that it cannot make again",
  async () => {
    using folder = createTestProject();
    const path = join(folder.path, "package-lock.json");
    rmSync(path);
    folder.write("shared.json", "shared\n");
    symlinkSync("shared.json", path);
    const before = readAll(folder);
    const result = await changeProject({
      project: folder.path,
      plan: async () => toResult(createPlan(folder)),
      async install() {
        rmSync(path);
        folder.write("package-lock.json", "changed\n");
        // Such as on Windows without the rights for a link.
        vi.mocked(symlinkSync).mockImplementationOnce(() => {
          throw new Error("EPERM");
        });
        return false;
      },
    });
    expect(result).toMatchObject({
      code: "WRITE",
      message: `Something went wrong. These files could not be put back: ${path}.`,
    });
    expect(readAll(folder)).toEqual({
      ...before,
      "package-lock.json": "shared\n",
    });
  },
);

test("makes no plan when the signal aborts before it", async () => {
  using folder = createTestProject();
  const before = readAll(folder);
  const controller = new AbortController();
  const plan = vi.fn(async () => toResult(createPlan(folder)));
  const { signal } = controller;
  const promise = changeProject({ project: folder.path, plan, signal });
  // Here, the call makes its lock.
  controller.abort(new Error("Stopped"));
  await expect(promise).rejects.toBe(signal.reason);
  expect(plan).not.toHaveBeenCalled();
  expect(readAll(folder)).toEqual(before);
});

test("writes nothing when a file changed after the plan", async () => {
  using folder = createTestProject();
  const plan = createPlan(folder);
  const params = { project: folder.path, plan: async () => toResult(plan) };
  folder.write("src/index.css", "mine {}\n");
  const before = readAll(folder);
  const failure = { ok: false, code: "CHANGED" };
  expect(await changeProject(params)).toMatchObject({
    ...failure,
    message: "src/index.css changed in the meantime, so nothing was written.",
  });
  expect(readAll(folder)).toEqual(before);

  folder.write("src/index.css", "a {}\n");
  const result = await changeProject({
    ...params,
    async install() {
      changePackages(folder);
      folder.write("src/ui/utils/new.ts", "mine\n");
      return true;
    },
  });
  expect(result).toMatchObject(failure);
  expect(readAll(folder)).toEqual({
    ...before,
    "src/index.css": "a {}\n",
    "src/ui/utils/new.ts": "mine\n",
  });
});

test("changes nothing when there is no plan", async () => {
  using folder = createTestProject();
  const before = readAll(folder);
  const failure = { ok: false, code: "NETWORK", message: "No" } as const;
  const plan = async () => failure;
  expect(await changeProject({ project: folder.path, plan })).toBe(failure);
  expect(readAll(folder)).toEqual(before);
});

test("two calls at once make their plans one after the other", async () => {
  using folder = createFolder();
  folder.write("package.json", "{}\n");
  const add = (name: string) =>
    changeProject({
      project: folder.path,
      async plan() {
        const files = readAll(folder);
        const before = files["ariakit.json"] ?? null;
        // Longer than the time after which a waiting call looks again.
        await wait(100);
        const text = `${before ?? ""}${name}\n`;
        const write = [{ path: "ariakit.json", text, before }];
        return toResult(createPlan(folder, { write, remove: [] }));
      },
    });
  const results = await Promise.all([add("a"), add("b"), add("c")]);
  expect(results.map((result) => result.ok)).toEqual([true, true, true]);
  const lines = folder.read("ariakit.json").trim().split("\n");
  expect(lines.sort()).toEqual(["a", "b", "c"]);
});

test("puts the lock file back when the project is a link", async () => {
  using folder = createFolder();
  using other = createFolder();
  folder.write(".git/HEAD", "");
  folder.write("package-lock.json", "\n");
  folder.write("apps/web/package.json", "{}\n");
  const project = join(other.path, "web");
  symlinkSync(join(folder.path, "apps/web"), project, "junction");
  const before = readAll(folder);
  const write = [{ path: "a.ts", text: "", before: null }];
  const result = await changeProject({
    project,
    plan: async () =>
      toResult(createPlan(folder, { project, write, remove: [] })),
    async install() {
      const locks = Object.keys(readAll(folder)).filter((path) =>
        path.endsWith(".ariakit.lock"),
      );
      expect(locks).toEqual([".ariakit.lock", "apps/web/.ariakit.lock"]);
      folder.write("package-lock.json", "changed\n");
      return false;
    },
  });
  expect(result).toMatchObject({ ok: false, code: "INSTALL" });
  expect(readAll(folder)).toEqual(before);
});

test("two projects of a monorepo do not install at once", async () => {
  using folder = createFolder();
  folder.write(".git/HEAD", "");
  folder.write("package-lock.json", "\n");
  folder.write("apps/web/package.json", "{}\n");
  folder.write("apps/docs/package.json", "{}\n");
  const add = (name: string, time: number, isInstalled: boolean) => {
    const project = join(folder.path, "apps", name);
    const write = [{ path: "a.ts", text: "", before: null }];
    return changeProject({
      project,
      plan: async () =>
        toResult(createPlan(folder, { project, write, remove: [] })),
      async install() {
        // A call without an install takes only this one.
        expect(existsSync(join(project, ".ariakit.lock"))).toBe(true);
        const text = folder.read("package-lock.json");
        folder.write("package-lock.json", `${text}${name}\n`);
        await wait(time);
        return isInstalled;
      },
    });
  };
  const results = await Promise.all([
    add("web", 300, false),
    // Without the lock, this one would end first.
    add("docs", 0, true),
  ]);
  expect(results).toMatchObject([{ code: "INSTALL" }, { ok: true }]);
  // The first call puts its file back, and must not remove this line.
  expect(folder.read("package-lock.json")).toBe("\ndocs\n");
  expect(existsSync(join(folder.path, ".ariakit.lock"))).toBe(false);
});

test("says that another program changes the project", async () => {
  using folder = createTestProject();
  const plan = vi.fn(async () => toResult(createPlan(folder)));
  const failure = { ok: false, code: "BUSY" };
  const lock = vi.mocked(acquireLock);
  for (const [install, timeout] of [
    [undefined, 10_000],
    // Another call can install packages, and that takes longer.
    [async () => true, 300_000],
  ] as const) {
    lock.mockClear();
    lock.mockResolvedValueOnce(null);
    const params = { project: folder.path, plan, install };
    expect(await changeProject(params)).toMatchObject(failure);
    expect(lock.mock.calls).toMatchObject([[expect.any(String), { timeout }]]);
  }
  expect(plan).not.toHaveBeenCalled();
});

test("never writes a file outside of the project", async () => {
  using folder = createTestProject();
  const before = readAll(folder);
  const write = [{ path: "../a.ts", text: "", before: null }];
  const plan = async () => toResult(createPlan(folder, { write }));
  const install = vi.fn(async () => true);
  const params = { project: folder.path, plan, install };
  expect(await changeProject(params)).toMatchObject({
    code: "CONFIG",
    message: "../a.ts leads out of the project, so nothing was written.",
  });
  expect(install).not.toHaveBeenCalled();
  expect(readAll(folder)).toEqual(before);
});

test("sees that a folder became a link out of the project", async () => {
  using folder = createTestProject();
  using other = createFolder();
  const before = readAll(folder);
  const result = await changeProject({
    project: folder.path,
    plan: async () => toResult(createPlan(folder)),
    async install() {
      symlinkSync(other.path, join(folder.path, "src/ui"), "junction");
      return true;
    },
  });
  expect(result).toMatchObject({ ok: false, code: "CONFIG" });
  expect(readAll(folder)).toEqual(before);
  expect(readAll(other)).toEqual({});
});

test.each(["src/ui", "src/ui/utils/new.ts"])(
  "a link that leads nowhere creates nothing outside (%s)",
  async (path) => {
    using folder = createTestProject();
    using other = createFolder();
    const target = join(folder.path, path);
    mkdirSync(dirname(target), { recursive: true });
    symlinkSync(join(other.path, "missing"), target, "junction");
    const before = readAll(folder);
    const plan = async () => toResult(createPlan(folder));
    const result = await changeProject({ project: folder.path, plan });
    expect(readAll(other)).toEqual({});
    expect(result).toMatchObject({ ok: false, code: "CONFIG" });
    expect(readAll(folder)).toEqual(before);
  },
);

test.runIf(canLockFolder).each<[string, Partial<Plan>]>([
  ["write", { remove: [] }],
  ["remove", { write: [] }],
])("installs nothing when it cannot %s a file", async (_name, changes) => {
  using folder = createTestProject();
  const before = readAll(folder);
  const path = join(folder.path, "src");
  chmodSync(path, 0o500);
  // Otherwise, nobody can remove the folder at the end of the test.
  using _access = { [Symbol.dispose]: () => chmodSync(path, 0o700) };
  const install = vi.fn(async () => true);
  const plan = async () => toResult(createPlan(folder, changes));
  const params = { project: folder.path, plan, install };
  expect(await changeProject(params)).toMatchObject({
    code: "WRITE",
    message: `Cannot read or write ${path} (EACCES).`,
  });
  expect(install).not.toHaveBeenCalled();
  expect(readAll(folder)).toEqual(before);
});

test("a file error of the plan is a result too", async () => {
  using folder = createTestProject();
  folder.write("folder.txt", "");
  const plan = async () => {
    readdirSync(join(folder.path, "folder.txt"));
    return toResult(createPlan(folder));
  };
  const params = { project: folder.path, plan };
  expect(await changeProject(params)).toMatchObject({ code: "WRITE" });
});

test.each(["missing", "src", "package.json"])(
  "says that %s is no project",
  async (path) => {
    using folder = createTestProject();
    const before = readAll(folder);
    const project = join(folder.path, path);
    const plan = vi.fn(async () => toResult(createPlan(folder)));
    expect(await changeProject({ project, plan })).toMatchObject({
      code: "PROJECT",
      message: `There is no package.json in ${project}.`,
      data: { nearest: folder.path },
    });
    expect(plan).not.toHaveBeenCalled();
    expect(readAll(folder)).toEqual(before);
  },
);
