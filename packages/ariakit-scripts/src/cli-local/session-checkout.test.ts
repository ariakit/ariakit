import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { getSessionWorktree, runServer } from "./session-checkout.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

// The last test starts pnpm, which installs a package.
const TIMEOUT = 60_000;

function createRepository() {
  const temp = fs.mkdtempDisposableSync(join(os.tmpdir(), "cli-session-"));
  // Git answers with the real path, and the temporary folder can be a link.
  const main = join(fs.realpathSync(temp.path), "main");
  const env = {
    ...process.env,
    // Without the settings of the person, such as the signature of commits.
    GIT_CONFIG_GLOBAL: os.devNull,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
  const git = (...args: string[]) => execFileSync("git", args, { env });
  git("init", "-q", main);
  git("-C", main, "commit", "-q", "--allow-empty", "-m", "First");
  const addWorktree = (name: string) => {
    const path = join(main, ".claude/worktrees", name);
    git("-C", main, "worktree", "add", "-q", path);
    return path;
  };
  return { main, addWorktree, [Symbol.dispose]: () => temp[Symbol.dispose]() };
}

test("finds the worktree of a session from the main checkout", () => {
  using repository = createRepository();
  const { main, addWorktree } = repository;
  const worktree = addWorktree("first");
  const folder = join(worktree, "app/src");
  fs.mkdirSync(folder, { recursive: true });
  expect(getSessionWorktree(main, worktree)).toBe(worktree);
  expect(getSessionWorktree(main, folder)).toBe(worktree);
});

test("stays in the checkout where the server is right", () => {
  using repository = createRepository();
  using other = createRepository();
  const { main, addWorktree } = repository;
  const worktree = addWorktree("first");
  expect(getSessionWorktree(main, main)).toBeUndefined();
  expect(getSessionWorktree(worktree, main)).toBeUndefined();
  expect(getSessionWorktree(worktree, worktree)).toBeUndefined();
  expect(getSessionWorktree(worktree, addWorktree("second"))).toBeUndefined();
  expect(getSessionWorktree(main, other.addWorktree("first"))).toBeUndefined();
});

test("stays without the folder of a session", () => {
  using repository = createRepository();
  const { main } = repository;
  expect(getSessionWorktree(main)).toBeUndefined();
  expect(getSessionWorktree(main, "")).toBeUndefined();
  expect(getSessionWorktree(main, "${PWD:-}")).toBeUndefined();
  expect(getSessionWorktree(main, join(main, "missing"))).toBeUndefined();
});

test(
  "installs the packages before the server",
  { timeout: TIMEOUT },
  async () => {
    using temp = fs.mkdtempDisposableSync(join(os.tmpdir(), "cli-session-"));
    const dir = fs.realpathSync(temp.path);
    const write = (name: string, text: string) => {
      fs.writeFileSync(join(dir, name), text);
    };
    fs.mkdirSync(join(dir, "local"));
    write(
      "local/package.json",
      JSON.stringify({ name: "local", main: "a.cjs" }),
    );
    write("local/a.cjs", "module.exports = 'installed';");
    write("pnpm-workspace.yaml", "packages: []\n");
    const scripts = { ariakit: "node server.cjs" };
    const dependencies = { local: "link:./local" };
    write("package.json", JSON.stringify({ scripts, dependencies }));
    write(
      "server.cjs",
      `const args = process.argv.slice(2);
    const local = require("local");
    const result = JSON.stringify({ args, local, dir: process.cwd() });
    require("node:fs").writeFileSync("result.json", result);
    process.exit(3);`,
    );
    // The server that starts this one is a script of pnpm, which sets this.
    vi.stubEnv("pnpm_config_verify_deps_before_run", "false");
    expect(await runServer(dir)).toBe(3);
    const result = fs.readFileSync(join(dir, "result.json"), "utf8");
    expect(JSON.parse(result)).toEqual({
      args: ["mcp"],
      local: "installed",
      dir,
    });
  },
);
