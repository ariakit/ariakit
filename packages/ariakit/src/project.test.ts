import { chmodSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { findMonorepoPackages, findProject, readProject } from "./project.ts";
import { createFolder, createProject } from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";

function writePackage(folder: TestFolder, path: string, content: object) {
  folder.write(join(path, "package.json"), JSON.stringify(content));
}

const react = { dependencies: { react: "^19.0.0" } };

test.each([
  ["astro", "astro"],
  ["next", "next"],
  ["next-src", "next"],
  ["react-router", "react-router"],
  ["tanstack-start", "tanstack-start"],
  ["vite", "vite"],
] as const)("knows the framework of a new %s project", (name, framework) => {
  using folder = createProject(name);
  const result = readProject(folder.path);
  expect(result).toMatchObject({
    ok: true,
    value: { path: folder.path, framework, config: null },
  });
});

test("a project can have no framework that we know", () => {
  using folder = createFolder();
  writePackage(folder, "", react);
  expect(readProject(folder.path)).toEqual({
    ok: true,
    value: {
      path: folder.path,
      framework: "other",
      dependencies: { react: "^19.0.0" },
      devPackages: [],
      packageManager: "npm",
      hasYarn1: false,
      config: null,
      configText: null,
    },
  });
});

test("reads the dependencies of each type", () => {
  using folder = createFolder();
  writePackage(folder, "", {
    name: "own-name",
    // `optionalDependencies` wins, as in npm.
    dependencies: { react: "^19.0.0", sharp: "2.0.0" },
    devDependencies: { react: "19.1.0", "@acme/ui": "workspace:*", clsx: "2" },
    optionalDependencies: { sharp: "1.0.0", clsx: "2.1.1" },
    peerDependencies: { react: ">=18", clava: "0.7.5" },
  });
  expect(readProject(folder.path)).toMatchObject({
    value: {
      dependencies: {
        "@acme/ui": "workspace:*",
        clava: "0.7.5",
        clsx: "2.1.1",
        react: "^19.0.0",
        sharp: "1.0.0",
      },
      devPackages: ["@acme/ui"],
    },
  });
});

test("reads a package.json with a byte order mark", () => {
  using folder = createFolder();
  folder.write("package.json", `\uFEFF${JSON.stringify(react)}`);
  expect(readProject(folder.path)).toMatchObject({
    value: { dependencies: { react: "^19.0.0" } },
  });
});

test("only the commands look for a package.json around a folder", () => {
  using folder = createFolder();
  writePackage(folder, "app", react);
  const project = join(folder.path, "app");
  const inside = join(project, "src/pages");
  mkdirSync(inside, { recursive: true });
  expect(findProject(project)).toEqual({ ok: true, value: project });
  expect(findProject(inside)).toEqual({ ok: true, value: project });
  expect(readProject(inside)).toEqual({
    ok: false,
    code: "PROJECT",
    message: `There is no package.json in ${inside}.`,
    data: {},
  });
});

test("says when there is no project", () => {
  using folder = createFolder();
  expect(findProject(folder.path)).toEqual({
    ok: false,
    code: "PROJECT",
    message: `There is no package.json in ${folder.path} or in a folder around it.`,
    data: {},
  });
});

test.each(["{", "[]", '{"dependencies":["react"]}'])(
  "says that a package.json is broken (%s)",
  (text) => {
    using folder = createFolder();
    folder.write("package.json", text);
    expect(readProject(folder.path)).toMatchObject({
      code: "PROJECT",
      message: `The package.json in ${folder.path} is broken.`,
    });
  },
);

test("a broken ariakit.json stops", () => {
  using folder = createProject("vite");
  folder.write("ariakit.json", "{");
  expect(readProject(folder.path)).toMatchObject({ code: "CONFIG" });
});

test.each([
  ["workspaces", { workspaces: ["apps/*"] }, null],
  ["pnpm-workspace.yaml", {}, "packages:\n  - apps/*\n"],
])("lists the packages with React of a monorepo (%s)", (_name, root, yaml) => {
  using folder = createFolder();
  writePackage(folder, "", root);
  if (yaml) {
    folder.write("pnpm-workspace.yaml", yaml);
  }
  writePackage(folder, "apps/web", react);
  writePackage(folder, "apps/api", { dependencies: { hono: "4.0.0" } });
  writePackage(folder, "packages/group/ui", {
    peerDependencies: { react: "*" },
  });
  writePackage(folder, "node_modules/other", react);
  writePackage(folder, "apps/web/.next/types", react);
  expect(readProject(folder.path)).toEqual({
    ok: false,
    code: "PROJECT",
    message: `${folder.path} is the root of a monorepo, and it has no React.`,
    data: { packages: ["apps/web", "packages/group/ui"] },
  });
});

test("a pnpm-workspace.yaml with only settings is no monorepo", () => {
  using folder = createFolder();
  writePackage(folder, "", {});
  folder.write("pnpm-workspace.yaml", "minimumReleaseAge: 1440\n");
  expect(readProject(folder.path)).toMatchObject({ ok: true });
});

test("the root of a monorepo can be a project itself", () => {
  using folder = createFolder();
  writePackage(folder, "", { ...react, workspaces: ["packages/*"] });
  expect(readProject(folder.path)).toMatchObject({ ok: true });
});

test.each([
  ["package-lock.json", "npm"],
  ["npm-shrinkwrap.json", "npm"],
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
])("knows the package manager from %s", (file, packageManager) => {
  using folder = createFolder();
  writePackage(folder, "", react);
  folder.write(file, "");
  expect(readProject(folder.path)).toMatchObject({ value: { packageManager } });
});

test("the package manager in package.json comes before a lock file", () => {
  using folder = createFolder();
  folder.write(".git/HEAD", "");
  folder.write("app/yarn.lock", "");
  writePackage(folder, "app", react);
  const project = join(folder.path, "app");
  const expectManager = (packageManager: string) => {
    expect(readProject(project)).toMatchObject({ value: { packageManager } });
  };
  expectManager("yarn");
  // The root of the monorepo says it for all packages.
  writePackage(folder, "", { packageManager: "pnpm@12.30.1" });
  expectManager("pnpm");
  writePackage(folder, "", {
    devEngines: { packageManager: { name: "bun", onFail: "warn" } },
  });
  expectManager("bun");
  // Nobody can install with these.
  writePackage(folder, "", { packageManager: "other@1.0.0" });
  expectManager("yarn");
});

test("knows Yarn 1 from package.json or from its lock file", () => {
  using folder = createFolder();
  folder.write(".git/HEAD", "");
  writePackage(folder, "app", react);
  const expectYarn1 = (hasYarn1: boolean) => {
    const result = readProject(join(folder.path, "app"));
    expect(result).toMatchObject({ value: { hasYarn1 } });
  };
  expectYarn1(false);
  folder.write("app/yarn.lock", "# THIS IS A FILE.\n# yarn lockfile v1\n");
  expectYarn1(true);
  // The root of the monorepo says it for all packages.
  writePackage(folder, "", { packageManager: "yarn@4.19.0" });
  expectYarn1(false);
  writePackage(folder, "", {});
  folder.write("app/yarn.lock", "__metadata:\n  version: 8\n");
  expectYarn1(false);
  writePackage(folder, "", { packageManager: "yarn@1.22.22" });
  expectYarn1(true);
});

test("a project that is a link has the package manager of its target", () => {
  using folder = createFolder();
  using other = createFolder();
  folder.write(".git/HEAD", "");
  folder.write("pnpm-lock.yaml", "");
  writePackage(folder, "app", react);
  const project = join(other.path, "app");
  symlinkSync(join(folder.path, "app"), project, "junction");
  expect(readProject(project)).toMatchObject({
    value: { path: project, packageManager: "pnpm" },
  });
});

test("finds the packages around a project, also through a link", () => {
  using folder = createFolder();
  using other = createFolder();
  folder.write("pnpm-lock.yaml", "");
  writePackage(folder, "", { ...react, workspaces: ["apps/*"] });
  writePackage(folder, "apps/web", react);
  writePackage(folder, "packages/ui", react);
  const link = join(other.path, "ui");
  symlinkSync(join(folder.path, "packages/ui"), link, "junction");
  for (const project of [join(folder.path, "packages/ui"), link]) {
    const found = findMonorepoPackages(project, "react");
    const names = found.map(({ name }) => name);
    expect(names).toEqual([".", "apps/web", "packages/ui"]);
    for (const { name, path } of found) {
      expect(join(project, path)).toBe(join(folder.path, name));
    }
  }
});

// A folder has no such setting on Windows, and root can read everything.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "a folder that nobody can open does not stop the search",
  () => {
    using folder = createFolder();
    folder.write("package-lock.json", "{}");
    writePackage(folder, "", { workspaces: ["packages/*"] });
    writePackage(folder, "packages/ui", react);
    folder.write("docker/data/file", "");
    const data = join(folder.path, "docker/data");
    chmodSync(data, 0);
    try {
      const project = join(folder.path, "packages/ui");
      expect(findMonorepoPackages(project, "react")).toHaveLength(1);
    } finally {
      chmodSync(data, 0o700);
    }
  },
);

test("a lock file outside of the repository does not count", () => {
  using folder = createFolder();
  folder.write("yarn.lock", "");
  folder.write("repository/.git/HEAD", "");
  writePackage(folder, "repository/app", react);
  expect(readProject(join(folder.path, "repository/app"))).toMatchObject({
    value: { packageManager: "npm" },
  });
});

test.each([
  ["package-lock.json", "npm"],
  ["bun.lock", "bun"],
])("a package.json around a project with %s does not count", (file, name) => {
  using folder = createFolder();
  // Such as in the home folder of a person.
  writePackage(folder, "", { packageManager: "yarn@1.22.22" });
  writePackage(folder, "app", react);
  const project = join(folder.path, "app");
  const getManager = () => {
    const result = readProject(project);
    return result.ok && result.value.packageManager;
  };
  expect(getManager()).toBe("npm");
  folder.write(`app/${file}`, "");
  expect(getManager()).toBe(name);
});
