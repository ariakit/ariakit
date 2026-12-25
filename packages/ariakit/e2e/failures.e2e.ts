// What a command leaves behind when something stops it. The whole project must
// be as before, and the same command must then do all of its work.
import { statSync } from "node:fs";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";
import { loginFileSchema, projectConfigSchema } from "../src/protocol.ts";
import { viteApp } from "./utils/dialog.ts";
import {
  closeFile,
  readFile,
  readFolder,
  readJson,
  restoreFolder,
  writeFile,
  writeJson,
} from "./utils/files.ts";
import { expect, test, waitForAreas } from "./utils/fixtures.ts";
import type { RunResult } from "./utils/machine.ts";
import { parseJson } from "./utils/machine.ts";
import { allowCode, getCodePattern, signUp } from "./utils/person.ts";
import { createWaitingPnpm } from "./utils/pnpm.ts";
import { createProject, runScript } from "./utils/project.ts";
import { startProxy } from "./utils/proxy.ts";
import { getSignIn, getValue } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { getFileIds, readVersion, saveVersions } from "./utils/versions.ts";
import { waitAtMost, waitUntil } from "./utils/wait.ts";

// No permission stops root.
const isRoot = process.getuid?.() === 0;

// What `ulimit` counts.
const blockSize = 512;

/**
 * Starts a command that cannot write a file with more blocks than this. The
 * file has a part of the text then, as on a full disk.
 */
function limitFileSize(blocks: number) {
  return ["sh", "-c", `ulimit -f ${blocks} && exec "$0" "$@"`];
}

for (const name of ["add", "update"] as const) {
  test(`${name} writes all files or none`, async ({
    page,
    folder,
    machine,
  }) => {
    const isUpdate = name === "update";
    waitForAreas("CLI", ...(isUpdate ? (["Update"] as const) : []));
    await saveVersions(isUpdate ? "first" : "second");
    const { path } = await createProject({
      kind: "vite",
      path: join(folder, "My project"),
    });
    await signIn({ page, machine, path });
    const add = ["add", "ui/dialog"];
    if (isUpdate) {
      getValue(await machine.runJson(path, ...add));
      await saveVersions("first", "second");
    }
    const args = isUpdate ? ["update"] : add;
    const before = readFolder(path);
    getValue(await machine.runJson(path, ...args));
    const after = readFolder(path);
    const changedFiles = Object.keys(after).filter(
      (file) => after[file] !== before[file],
    );
    restoreFolder(path, before);
    using proxy = await startProxy(machine, join(folder, "proxy config"));

    const start = (prefix?: string[]) =>
      proxy.machine.start(path, [...args, "--json"], { prefix });

    const checkError = (output: RunResult, code: string) => {
      const { exitCode, result } = parseJson(output);
      expect({ exitCode, result }).toMatchObject({
        exitCode: 1,
        result: { ok: false, code },
      });
      expect(readFolder(path)).toEqual(before);
      return result.ok ? "" : result.message;
    };

    /** Checks a command that can end before the signal comes. */
    const checkInterrupted = (output: RunResult) => {
      const isDone = output.stdout !== "";
      if (isDone) {
        expect(parseJson(output).result).toMatchObject({ ok: true });
        // The signal can also come after the result, when the process ends.
        expect([0, 130]).toContain(output.exitCode);
      } else {
        expect(output).toMatchObject({ exitCode: 130 });
      }
      expect(readFolder(path)).toEqual(isDone ? after : before);
      restoreFolder(path, before);
      return isDone;
    };

    await test.step("a full disk", async () => {
      const getBlocks = (file: string) =>
        Buffer.byteLength(after[file] ?? "") / blockSize;
      const limit = Math.ceil(Math.max(...changedFiles.map(getBlocks))) - 1;
      const largeFiles = changedFiles.filter((file) => getBlocks(file) > limit);
      const { result } = start(limitFileSize(limit));
      const message = checkError(await result, "WRITE");
      const files = largeFiles.filter((file) => message.includes(file));
      expect(files, message).toHaveLength(1);
    });

    if (!isRoot) {
      // The last file, and one that is there before the command.
      const file = changedFiles.find(
        (file) => Object.hasOwn(before, file) && file !== "ariakit.json",
      );
      if (!file) throw new Error("The command changed no file");
      for (const closedFile of ["ariakit.json", file]) {
        await test.step(`no permission for ${closedFile}`, async () => {
          using _ = closeFile(path, closedFile);
          checkError(await start().result, "WRITE");
        });
      }
    }

    await test.step("no network from each request on", async () => {
      for (let request = 1; ; request++) {
        void proxy.fail(request, true);
        const output = await start().result;
        if (output.exitCode === 0) {
          expect(request).toBeGreaterThan(1);
          expect(readFolder(path)).toEqual(after);
          break;
        }
        checkError(output, "NETWORK");
      }
      restoreFolder(path, before);
    });

    await test.step("Ctrl+C during each request", async () => {
      for (let request = 1; ; request++) {
        const failure = proxy.fail(request, false);
        const command = start();
        await waitAtMost(
          30,
          () => `request ${request}`,
          Promise.race([failure, command.result]),
        );
        const isDone = checkInterrupted(await command.interrupt());
        if (isDone) break;
      }
      proxy.repair();
    });

    await test.step("Ctrl+C between the files", async () => {
      const getTimes = () =>
        changedFiles
          .map((file) => statSync(join(path, file), { throwIfNoEntry: false }))
          .map((stats) => stats?.mtimeMs)
          .join();
      for (let delay = 0; delay < 10; delay++) {
        const times = getTimes();
        const command = start();
        await waitUntil(
          "the first file",
          () => !command.isRunning() || getTimes() !== times,
        );
        // Each round stops the command a little later.
        await setTimeout(delay);
        checkInterrupted(await command.interrupt());
      }
    });

    getValue(await machine.runJson(path, ...args));
    expect(readFolder(path)).toEqual(after);
  });
}

test("Ctrl+C during the install", async ({ page, folder, machine }) => {
  waitForAreas("CLI");
  await saveVersions("second");
  const project = await createProject({
    kind: "vite",
    path: join(folder, "My project"),
    hasPackages: false,
  });
  const { path } = project;
  await signIn({ page, machine, path });
  const files = readFolder(path);
  const args = ["add", "ui/dialog", "--json"];

  for (const moment of ["before", "after"] as const) {
    await test.step(`${moment} the install`, async () => {
      const pnpmPath = join(folder, `pnpm ${moment}`);
      const pnpm = createWaitingPnpm(pnpmPath, moment, machine);
      const command = machine.start(path, args, { env: pnpm.env });
      await pnpm.waitForInstall(command);
      if (moment === "after") {
        expect(readFile(path, "package.json")).not.toBe(files["package.json"]);
      }
      const output = await command.interrupt();
      expect(output).toMatchObject({ exitCode: 130, stdout: "" });
      expect(readFolder(path)).toEqual(files);
    });
  }

  getValue(parseJson(await machine.run(path, ...args)));
  writeFile(path, "src/App.tsx", viteApp);
  await runScript(project, "build");
});

test("a command waits for another one only while that one lives", async ({
  page,
  folder,
  machine,
}) => {
  waitForAreas("CLI");
  await saveVersions("second");
  const { path } = await createProject({
    kind: "vite",
    path: join(folder, "My project"),
    hasPackages: false,
  });
  await signIn({ page, machine, path });
  const { manifest } = readVersion("second");
  const files = readFolder(path);

  /** Starts a command that waits in its install, and one that waits for it. */
  const startTwo = async (name: string) => {
    const pnpm = createWaitingPnpm(join(folder, name), "before", machine);
    const first = machine.start(path, ["add", "ui/dialog", "--json"], {
      env: pnpm.env,
    });
    await pnpm.waitForInstall(first);
    const second = machine.start(path, ["add", "ui/tabs", "--json"]);
    // Nothing shows that it waits. It would be done after this time.
    await setTimeout(5000);
    expect(second.isRunning()).toBe(true);
    return { pnpm, first, second };
  };

  const checkFiles = (name: string) => {
    const { files } = projectConfigSchema.parse(readJson(path, "ariakit.json"));
    expect(files).toEqual(getFileIds(manifest, name).sort());
  };

  await test.step("Ctrl+C stops only the one that waits", async () => {
    const { pnpm, first, second } = await startTwo("first pnpm");
    const output = await second.interrupt();
    expect(output).toMatchObject({ exitCode: 130, stdout: "" });
    pnpm.release();
    getValue(parseJson(await first.result));
    checkFiles("ui/dialog");
  });

  restoreFolder(path, files);

  await test.step("a killed one stops nobody", async () => {
    const { first, second } = await startTwo("second pnpm");
    first.kill();
    getValue(parseJson(await second.waitForEnd(60)));
    checkFiles("ui/tabs");
  });
});

test("a person stops login with Ctrl+C and goes on later", async ({
  page,
  folder,
  machine,
}) => {
  const startLogin = async () => {
    const command = machine.start(folder, ["login"], { hasTerminal: true });
    const getText = () => stripVTControlCharacters(command.getOutput());
    await waitUntil(
      "the link",
      () => !command.isRunning() || getText().includes("/device/"),
    );
    // It waits for the person now, and does not end alone.
    await setTimeout(1000);
    expect(command.isRunning()).toBe(true);
    return { command, getText };
  };

  const first = await startLogin();
  const { deviceCode } = machine.readLogin();
  expect(await first.command.interrupt()).toMatchObject({ exitCode: 130 });
  expect(machine.readLogin()).toEqual({ deviceCode });

  // Both have the same code, so the link in the first text still works.
  const { url, userCode } = getSignIn(await machine.runJson(folder, "login"));
  const second = await startLogin();
  for (const text of [first.getText(), second.getText()]) {
    expect(text).toContain(url);
    expect(text).toMatch(getCodePattern(userCode));
  }
  const email = await signUp(page, url);
  await allowCode(page, userCode);
  const output = await second.command.waitForEnd(30);
  expect(output).toMatchObject({ exitCode: 0 });
  expect(second.getText()).toContain(email);
});

test("login needs a file that it can write", async ({ folder, machine }) => {
  test.skip(isRoot, "Root can write each file");
  const login = () => machine.runJson(folder, "login");
  {
    using _ = closeFile(join(folder, "config/ariakit"), "login.json");
    expect(await login()).toMatchObject({
      exitCode: 1,
      result: {
        ok: false,
        code: "WRITE",
        message: expect.stringContaining("login.json"),
      },
    });
  }
  getSignIn(await login());
});

test("a full disk does not delete a login", async ({ folder, machine }) => {
  getSignIn(await machine.runJson(folder, "login"));
  const file = "config/ariakit/login.json";
  const { format, logins } = loginFileSchema.parse(readJson(folder, file));
  // Another login makes the file larger than one block. Smaller files, such as
  // a lock, can still be written.
  logins["https://example.com"] = { token: "a".repeat(blockSize) };
  writeJson(folder, file, { format, logins });
  const text = readFile(folder, file);
  // From then on, a command asks the server again and writes the file.
  await setTimeout(6000);
  const login = machine.start(folder, ["login", "--json"], {
    prefix: limitFileSize(1),
  });
  expect(parseJson(await login.result)).toMatchObject({
    exitCode: 1,
    result: { ok: false, code: "WRITE" },
  });
  expect(readFile(folder, file)).toBe(text);
});
