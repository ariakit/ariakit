import { execFileSync, spawnSync } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { expect, test } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import { buildProgram } from "./build.ts";
import { getCommand } from "./next-steps.ts";
import { runProgram, startProgram } from "./test-utils/program.ts";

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

test("the help says how to start", async () => {
  const { stdout } = await runProgram(["--help"]);
  expect(stdout.slice(stdout.indexOf("Start with")))
    .toBe(`Start with this command:
  npx ariakit@latest add dialog

Exit codes:
  0    all done
  1    something is wrong, and nothing was written
  2    a person must act first, such as sign in
  130  you stopped it with Ctrl+C

More: https://next.ariakit.com/install/
`);
  const mcp = await runProgram(["mcp", "--help"]);
  expect(mcp.stdout).toContain(
    "Your editor starts this server. See https://next.ariakit.com/install/\n",
  );
});

test("the readme has only commands that work", () => {
  const readme = readFileSync(join(packagePath, "readme.md"), "utf8");
  const found = [...readme.matchAll(/npx (?:-y )?(\S+) ([a-z]+)/g)];
  expect(found.length).toBeGreaterThan(0);
  for (const [text, name, command] of found) {
    expect(getCommand(command ?? "")).toBe(`npx ${name} ${command}`);
    expect(commands, text).toContain(command);
  }
  // The site of the beta moves, and npm keeps the readme of each version. The
  // help has the address.
  expect(readme).not.toContain("next.ariakit.com");
  expect(readme).toContain("npx ariakit@latest --help");
});

test("without a command, it shows the help", async () => {
  const help = await runProgram(["--help"]);
  expect(await runProgram([])).toEqual(help);
  expect(help).toMatchObject({ exitCode: 0, stderr: "" });
});

const helpLine = "For help, run: npx ariakit@latest --help\n";

test.each([
  [
    ["ui/dialog"],
    `error: unknown command 'ui/dialog'\n${helpLine}If it is an example or a UI component, run: npx ariakit@latest add ui/dialog\n`,
  ],
  // The first word can be another mistake.
  [["remove", "dialog"], `error: unknown command 'remove'\n${helpLine}`],
  // Commander guesses too, but this person can mean `ui/link`.
  [
    ["link"],
    `error: unknown command 'link'\n(Did you mean list?)\n${helpLine}If it is an example or a UI component, run: npx ariakit@latest add link\n`,
  ],
])("an unknown command fails (%j)", async (args, stderr) => {
  expect(await runProgram(args)).toEqual({ exitCode: 1, stdout: "", stderr });
});

test.each([
  [["remove"], "unknown command 'remove'"],
  [["help", "remove"], "unknown command 'remove'"],
  [["login", "--force"], "unknown option '--force'"],
])(
  "with --json, wrong arguments print a result (%j)",
  async (args, message) => {
    const { exitCode, stdout } = await runProgram([...args, "--json"]);
    expect(exitCode).toBe(1);
    expect(JSON.parse(stdout)).toEqual({ ok: false, code: "REQUEST", message });
  },
);

test("help says that a command is unknown", async () => {
  expect(await runProgram(["help", "remove"])).toEqual({
    exitCode: 1,
    stdout: "",
    stderr:
      "error: unknown command 'remove'\nFor help, run: npx ariakit@latest --help\n",
  });
});

test.each(["nowhere", "localhost:4321", "http://192.168.0.2:4321"])(
  "says that ARIAKIT_URL is wrong (%s)",
  async (url) => {
    const env = { ARIAKIT_URL: url };
    const message =
      "ARIAKIT_URL must start with https://. For a server on this computer, http://localhost works too.";
    const { exitCode, stdout, stderr } = await runProgram(["login", "--json"], {
      env,
    });
    // It is an unexpected error, and it has no stack.
    expect({ exitCode, stderr }).toEqual({
      exitCode: 1,
      stderr: `error: ${message}\n`,
    });
    const failure = { ok: false, code: "REQUEST", message };
    expect(JSON.parse(stdout)).toEqual(failure);
  },
);

test
  .runIf("setGlobalProxyFromEnv" in http)
  .each(["ada:secret@127.0.0.1:7890", "http://ada:sec#ret@127.0.0.1:7890"])(
  "a wrong address of the proxy stops only the commands (%s)",
  async (url) => {
    const env = { https_proxy: url };
    // The address can have a password, so the message must not repeat it.
    const message =
      "The address of the proxy in HTTP_PROXY or HTTPS_PROXY is not valid. It must start with http:// or https://. A special character in the password must be encoded, such as %23 for #.";
    expect(await runProgram(["login"], { env })).toEqual({
      exitCode: 1,
      stdout: "",
      stderr: `error: ${message}\n`,
    });
    for (const args of [["--version"], ["login", "--help"]]) {
      const { exitCode } = await runProgram(args, { env });
      expect(exitCode, args.join(" ")).toBe(0);
    }
  },
);

test.each(["login", "logout", "add"])("%s has a help text", async (command) => {
  const { exitCode, stdout } = await runProgram([command, "--help"]);
  expect(exitCode).toBe(0);
  expect(stdout).toContain(`Usage: ariakit ${command}`);
  expect(stdout).toContain("--json");
});

test("the examples of a help text are commands to copy", async () => {
  const { stdout } = await runProgram(["add", "--help"]);
  expect(stdout).toContain("\n  npx ariakit@latest add ui/dialog ui/button\n");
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
    return [
      ...stderr.matchAll(
        /src\/(commands\/.+|mcp\/command|update-command)\.ts$/gm,
      ),
    ].map(([, path]) => path);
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
    "package/dist/format-worker.js",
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

test.each([["--help"], ["add", "--help"]])(
  "%s %s ends as usual when nobody reads the output",
  async (...args) => {
    using child = await startProgram(args);
    child.stdout.destroy();
    expect(await once(child, "close")).toEqual([0, null]);
  },
);
