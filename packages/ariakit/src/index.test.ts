import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { expect, test } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import { buildProgram } from "./build.ts";
import { runProgram } from "./test-utils/program.ts";

const packagePath = join(import.meta.dirname, "..");

const commands = ["login", "logout", "list", "docs", "add", "update", "mcp"];

test("prints the version and the commands", async () => {
  expect(await runProgram(["--version"])).toEqual({
    exitCode: 0,
    stdout: `${packageJson.version}\n`,
    stderr: "",
  });
  const { exitCode, stdout } = await runProgram(["--help"]);
  expect(exitCode).toBe(0);
  for (const command of commands) {
    expect(stdout).toMatch(new RegExp(`^  ${command} .*[a-z]`, "m"));
  }
  const help = await runProgram(["help", "add"]);
  expect(help.exitCode).toBe(0);
  expect(help.stdout).toContain("Usage: ariakit add");
});

test("an unknown command fails", async () => {
  const { exitCode, stdout, stderr } = await runProgram(["remove"]);
  expect(exitCode).toBe(1);
  expect(stdout).toBe("");
  expect(stderr).toContain("unknown command 'remove'");
});

test("with --json, a wrong command prints a result", async () => {
  const { exitCode, stdout } = await runProgram(["remove", "--json"]);
  expect(exitCode).toBe(1);
  expect(JSON.parse(stdout)).toEqual({
    ok: false,
    code: "REQUEST",
    message: "unknown command 'remove'",
  });
});

const notReady = commands.filter((command) => command !== "mcp");

test.each(notReady)("%s says that it is not ready", async (command) => {
  const { exitCode, stderr } = await runProgram([command, "dialog", "--yes"]);
  expect(exitCode).toBe(1);
  expect(stderr).toBe(`error: ${command} is not ready yet\n`);
});

test("loads only the commands that are in the arguments", () => {
  // Prints the address of each module that Node.js loads.
  const hooks = `data:text/javascript,${encodeURIComponent(`
    import { registerHooks } from "node:module";
    registerHooks({
      load(url, context, nextLoad) {
        console.error(url);
        return nextLoad(url, context);
      },
    });
  `)}`;
  const getLoaded = (...args: string[]) => {
    const index = join(packagePath, "src/index.ts");
    const { stderr } = spawnSync(
      process.execPath,
      ["--import", hooks, index, ...args],
      { encoding: "utf8" },
    );
    expect(stderr).toContain("src/index.ts");
    return [...stderr.matchAll(/src\/(.*command.*)\.ts$/gm)].map(
      ([, path]) => path,
    );
  };
  expect(getLoaded("--help")).toEqual([]);
  expect(getLoaded("list", "--help")).toEqual(["commands/list"]);
  expect(getLoaded("help", "mcp")).toEqual(["mcp/command"]);
});

test("the npm package has only the program and its texts", async () => {
  using folder = {
    path: mkdtempSync(join(tmpdir(), "ariakit-pack-")),
    [Symbol.dispose]() {
      rmSync(this.path, { recursive: true, force: true });
    },
  };
  // A copy, because the build and the archive would be in the repository.
  const copy = join(folder.path, "source");
  cpSync(packagePath, copy, {
    recursive: true,
    filter: (path) => !["node_modules", "dist"].includes(basename(path)),
  });
  await buildProgram(join(copy, "dist"));
  const archive = join(folder.path, "ariakit.tgz");
  execFileSync("pnpm", ["pack", "--out", archive], { cwd: copy });
  execFileSync("tar", ["-xzf", archive, "-C", folder.path]);

  const unpacked = join(folder.path, "package");
  const files = execFileSync("tar", ["-tzf", archive], { encoding: "utf8" });
  expect(files.trim().split("\n").sort()).toEqual([
    "package/dist/index.js",
    "package/dist/licenses.txt",
    "package/license",
    "package/package.json",
    "package/readme.md",
  ]);
  const packed = JSON.parse(
    readFileSync(join(unpacked, "package.json"), "utf8"),
  );
  expect(packed.bin).toEqual({ ariakit: "dist/index.js" });
  // Other packages must not depend on our files.
  expect(packed.exports).toEqual({ "./package.json": "./package.json" });
  expect(packed).not.toHaveProperty("dependencies");

  const program = join(unpacked, "dist/index.js");
  expect(readFileSync(program, "utf8")).toMatch(/^#!\/usr\/bin\/env node\n/);
  // The program works alone, with no package next to it.
  const output = execFileSync(process.execPath, [program, "--version"], {
    encoding: "utf8",
  });
  expect(output).toBe(`${packageJson.version}\n`);
  const licenses = readFileSync(join(unpacked, "dist/licenses.txt"), "utf8");
  const commanderVersion = packageJson.devDependencies.commander;
  expect(licenses).toContain(`commander ${commanderVersion}`);
});
