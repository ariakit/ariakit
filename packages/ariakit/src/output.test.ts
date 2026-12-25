import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { runProgram } from "./test-utils/program.ts";
import { createFolder, createProject, readAll } from "./test-utils/project.ts";
import { startSignedInServer } from "./test-utils/sign-in.ts";

const readCommands = [
  ["list"],
  ["list", "--json"],
  ["docs", "dialog"],
  ["docs", "dialog", "--json"],
  ["add", "dialog", "--dry-run"],
  ["add", "dialog", "--dry-run", "--json"],
];

function getError(code: string) {
  return `error: Cannot write the output (${code}). Check the free space of the disk.\n`;
}

describe.skipIf(process.platform === "win32")("with output in a file", () => {
  test.each(readCommands)("%s %s %s %s writes all of it", async (...args) => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    using folder = createFolder();
    const outputPath = join(folder.path, "the output.md");
    const options = { cwd: project.path };
    const { stdout, ...rest } = await runProgram(args, options);
    expect(await runProgram(args, { ...options, outputPath })).toEqual({
      ...rest,
      stdout: "",
    });
    expect(stdout.length).toBeGreaterThan(100);
    expect(readFileSync(outputPath, "utf8")).toBe(stdout);
  });

  test.each([
    ...readCommands.map((args) => ({ args, freeBlocks: 0 })),
    // Each is longer than one block, in the unit of each shell.
    { args: ["list", "--json"], freeBlocks: 1 },
    { args: ["add", "dialog", "--dry-run", "--json"], freeBlocks: 1 },
  ])(
    "$args fails on a disk with $freeBlocks free blocks",
    async ({ args, freeBlocks }) => {
      await using _context = await startSignedInServer();
      using project = createProject("vite");
      using folder = createFolder();
      const outputPath = join(folder.path, "output.md");
      const options = { cwd: project.path, outputPath, freeBlocks };
      expect(await runProgram(args, options)).toMatchObject({
        exitCode: 1,
        stderr: expect.stringContaining(getError("EFBIG")),
      });
      // The disk took what it could.
      expect(readFileSync(outputPath).length > 0).toBe(freeBlocks > 0);
    },
  );

  test.skipIf(!existsSync("/dev/full"))(
    "a change of the project is done without its output",
    async () => {
      await using _context = await startSignedInServer();
      using project = createProject("vite");
      const options = { cwd: project.path, outputPath: "/dev/full" };
      const args = ["add", "dialog", "--no-install"];
      const before = readAll(project);
      const dryRun = await runProgram([...args, "--dry-run"], options);
      expect(dryRun).toMatchObject({ exitCode: 1, stderr: getError("ENOSPC") });
      expect(readAll(project)).toEqual(before);
      for (const json of [[], ["--json"]]) {
        const result = await runProgram([...args, ...json], options);
        expect(result).toMatchObject({
          exitCode: 0,
          stderr: getError("ENOSPC"),
        });
      }
      expect(readAll(project)).toHaveProperty(["ariakit.json"]);
    },
  );

  test("an agent sees that the sign-in is lost", async () => {
    await using context = await startSignedInServer();
    // The next check is later, so the program writes nothing but its output.
    context.writeLogin({
      pending: {
        deviceCode: "device-code-1",
        userCode: "BCDFGHJK",
        url: `${context.server.url}/device?user_code=BCDFGHJK`,
        expiresAt: Date.now() + 600_000,
        interval: 5,
        nextCheckAt: Date.now() + 60_000,
      },
    });
    using folder = createFolder();
    const outputPath = join(folder.path, "output.json");
    const args = ["list", "--json"];
    const options = { cwd: folder.path };
    const { exitCode } = await runProgram(args, options);
    expect(exitCode).toBe(2);
    const full = { ...options, outputPath, freeBlocks: 0 };
    expect(await runProgram(args, full)).toMatchObject({
      exitCode: 1,
      stderr: getError("EFBIG"),
    });
  });
});
