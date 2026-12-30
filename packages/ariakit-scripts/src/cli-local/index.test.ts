import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

// These run the real program, and the last one builds a real version.
const TIMEOUT = 120_000;

function runLocal(home: string, ...args: string[]) {
  const { stdout, stderr, status } = spawnSync(
    process.execPath,
    [join(import.meta.dirname, "index.ts"), ...args],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        HOME: home,
        XDG_CONFIG_HOME: home,
        INIT_CWD: home,
      },
    },
  );
  return { stdout, stderr, status };
}

function createHome() {
  const temp = fs.mkdtempDisposableSync(join(os.tmpdir(), "cli-local-home-"));
  const loginFile = join(temp.path, "ariakit/login.json");
  fs.mkdirSync(join(temp.path, "ariakit"));
  const token = { token: "real" };
  const logins = {
    "https://ariakit.com": token,
    "https://next.ariakit.com": token,
  };
  fs.writeFileSync(loginFile, JSON.stringify({ format: 1, logins }));
  return {
    path: temp.path,
    readLogin: () => fs.readFileSync(loginFile, "utf8"),
    [Symbol.dispose]: () => temp[Symbol.dispose](),
  };
}

test("does not touch the login of the real site", { timeout: TIMEOUT }, () => {
  using home = createHome();
  const before = home.readLogin();
  const login = runLocal(home.path, "login");
  expect(login.stdout).toContain("the local version needs no account");
  expect(runLocal(home.path, "logout").status).toBe(0);
  expect(home.readLogin()).toBe(before);
  expect(fs.readdirSync(join(home.path, "ariakit"))).toEqual(["login.json"]);
});

test("the next steps start the local version", { timeout: TIMEOUT }, () => {
  using home = createHome();
  const { stdout } = runLocal(home.path, "--help");
  expect(stdout).toContain("pnpm -w ariakit add dialog");
  expect(stdout).not.toContain("npx");
});

// The bin of the package `ariakit` is the real program with the real login. A
// script with the same name wins over it.
test("the name starts the local version in each package", () => {
  const rootDir = join(import.meta.dirname, "../../../..");
  const args = ["ls-files", "package.json", "*/package.json"];
  const { stdout } = spawnSync("git", args, { cwd: rootDir, encoding: "utf8" });
  const scripts = stdout.split("\n").flatMap((file) => {
    if (!file) return [];
    const text = fs.readFileSync(join(rootDir, file), "utf8");
    const { scripts, dependencies, devDependencies } = JSON.parse(text);
    const hasBin = { ...dependencies, ...devDependencies }.ariakit;
    if (!hasBin && file !== "package.json") return [];
    const [node, path = ""] = scripts?.ariakit?.split(" ") ?? [];
    return [[file, node, join(rootDir, file, "..", path)]];
  });
  const entry = join(import.meta.dirname, "index.ts");
  expect(scripts.length).toBeGreaterThan(1);
  expect(scripts).toEqual(scripts.map(([file]) => [file, "node", entry]));
});

test("has the files of this checkout", { timeout: TIMEOUT }, () => {
  using home = createHome();
  const { stdout, status } = runLocal(home.path, "list", "ui", "--json");
  expect(status).toBe(0);
  const { value } = JSON.parse(stdout);
  expect(value.version).toMatch(/^local-/);
  expect(value.notice).toContain("local version of Ariakit");
  const names = value.items.map(({ name }: { name: string }) => name);
  expect(names).toContain("ui/dialog");
});
