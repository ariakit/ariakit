import { join } from "node:path";
import { expect, test } from "vitest";
import {
  anyRequirements,
  checkRequirements,
  comparePackages,
  getInstalledVersion,
  getPackageState,
} from "./packages.ts";
import type { Project } from "./project.ts";
import { readProject } from "./project.ts";
import {
  createFolder,
  createProject,
  installPackage,
} from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";

const requires = {
  react: ">=19",
  tailwindcss: ">=4.3.3",
};

function getProject(folder: TestFolder): Project {
  const result = readProject(folder.path);
  if (!result.ok) throw new Error(result.message);
  return result.value;
}

/** A project without its packages, as after `git clone`. */
function setDependencies(
  folder: TestFolder,
  dependencies: Record<string, string>,
) {
  folder.write("package.json", JSON.stringify({ dependencies }));
  return getProject(folder);
}

test.each([
  // The installed version, the range that we need, and what it is.
  ["1.94.0", "^1.94.0", "ok"],
  ["1.93.9", "^1.94.0", "too-old"],
  ["0.4.44", "^0.4.45", "too-old"],
  // Newer than the range. The project chose it.
  ["2.0.0", "^1.94.0", "ok"],
  ["0.5.0", "^0.4.45", "ok"],
  ["1.2.4", "1.2.3", "ok"],
  ["18.3.1", ">=19", "too-old"],
  ["19.0.0-rc.1", ">=19", "ok"],
  ["19.3.0-canary-1a2b3c-20261201", ">=19", "ok"],
  ["3.0.0-beta.1", "^3.0.0-beta.2", "too-old"],
  ["3.0.0-beta.2", "^3.0.0-beta.2", "ok"],
] as const)("%s installed for %s is %s", (version, range, state) => {
  using folder = createFolder();
  installPackage(folder, "a", version);
  // It counts more than the range of the project.
  const project = setDependencies(folder, { a: "*" });
  expect(getPackageState(project, "a", range)).toBe(state);
});

test.each([
  ["^19.3.1", ">=19", "ok"],
  ["^18 || ^19", ">=19", "ok"],
  [">=18", ">=19", "ok"],
  ["^18.2.0", ">=19", "too-old"],
  // The next install can bring one that fits.
  ["^4", ">=4.3.3", "ok"],
  ["~4.2.0", ">=4.3.3", "too-old"],
  ["^2.0.0", "^1.94.0", "ok"],
  // These say nothing about the version.
  ["latest", ">=19", "ok"],
  ["workspace:*", ">=19", "ok"],
  ["catalog:", ">=19", "ok"],
  ["npm:other@1.0.0", ">=19", "ok"],
] as const)("%s in package.json for %s is %s", (declared, range, state) => {
  using folder = createFolder();
  const project = setDependencies(folder, { a: declared });
  expect(getPackageState(project, "a", range)).toBe(state);
});

test.each([
  // The next install brings another version.
  ["^19.3.0", "18.3.1", "ok"],
  ["^17.0.0", "18.3.1", "too-old"],
  ["^18.0.0", "18.3.1", "too-old"],
  // Something else in the project chose the installed one.
  ["^18.0.0", "19.3.1", "ok"],
  ["catalog:", "18.3.1", "too-old"],
] as const)("%s with %s installed is %s", (declared, version, state) => {
  using folder = createFolder();
  installPackage(folder, "a", version);
  const project = setDependencies(folder, { a: declared });
  expect(getPackageState(project, "a", ">=19")).toBe(state);
});

test("finds a package at the root of a monorepo, but closer ones win", () => {
  using folder = createFolder();
  folder.write("pnpm-lock.yaml", "");
  installPackage(folder, "a", "1.0.0");
  installPackage(folder, "@acme/b", "1.0.0");
  folder.write(
    "apps/web/node_modules/a/package.json",
    JSON.stringify({ version: "2.0.0" }),
  );
  const project = join(folder.path, "apps/web");
  expect(getInstalledVersion(project, "a")).toBe("2.0.0");
  expect(getInstalledVersion(project, "@acme/b")).toBe("1.0.0");
  expect(getInstalledVersion(project, "c")).toBeUndefined();
});

test.each([
  ["with Git", "app/.git/HEAD"],
  ["with a lock file", "app/package-lock.json"],
  ["with nothing", "app/package.json"],
])("a package around a project %s does not count", (_, file) => {
  using folder = createFolder();
  // Such as in the home folder of a person.
  installPackage(folder, "a", "1.0.0");
  folder.write(file, "{}");
  const project = join(folder.path, "app");
  expect(getInstalledVersion(project, "a")).toBeUndefined();
});

test.each(["", "{", "[]", '{"version":1}'])(
  "a package with a broken package.json (%j) is not installed",
  (text) => {
    using folder = createFolder();
    folder.write("node_modules/a/package.json", text);
    const project = setDependencies(folder, { a: "^18.0.0" });
    expect(getInstalledVersion(folder.path, "a")).toBeUndefined();
    expect(getPackageState(project, "a", ">=19")).toBe("too-old");
  },
);

test("a broken package hides the one at the root of a monorepo", () => {
  using folder = createFolder();
  folder.write("pnpm-lock.yaml", "");
  installPackage(folder, "a", "1.0.0");
  // Node.js does not look at the root either.
  folder.write("apps/web/node_modules/a/package.json", "{");
  const project = join(folder.path, "apps/web");
  expect(getInstalledVersion(project, "a")).toBeUndefined();
});

test("a package that the project does not name is missing", () => {
  using folder = createFolder();
  installPackage(folder, "clava", "0.7.5");
  installPackage(folder, "@tabler/icons-react", "3.60.0");
  installPackage(folder, "@ariakit/react", "0.4.45");
  const project = setDependencies(folder, {
    "@tabler/icons-react": "^3.60.0",
    "@ariakit/react": "^0.4.45",
  });
  const packages = {
    "@ariakit/react": "^0.4.45",
    clava: "^0.7.5",
    "@tabler/icons-react": "^3.64.0",
  };
  expect(comparePackages(project, packages)).toEqual({
    missing: { clava: "^0.7.5" },
    tooOld: { "@tabler/icons-react": "^3.64.0" },
  });
});

test.each(["astro", "next", "react-router", "tanstack-start", "vite"] as const)(
  "a new %s project has all that it must have",
  (name) => {
    using folder = createProject(name);
    expect(checkRequirements(getProject(folder), requires)).toEqual({
      ok: true,
      value: {},
    });
  },
);

test.each([
  ["astro", "framework-guides/astro"],
  ["next", "framework-guides/nextjs"],
  ["react-router", "framework-guides/react-router"],
  ["tanstack-start", "framework-guides/tanstack-start"],
  ["vite", "using-vite"],
] as const)("shows the guide of Tailwind CSS for %s", (name, guide) => {
  using folder = createProject(name);
  const text = folder.read("package.json");
  folder.write("package.json", text.replace('"tailwindcss"', '"other"'));
  expect(checkRequirements(getProject(folder), requires)).toEqual({
    ok: false,
    code: "REQUIREMENT",
    message: "This project has no Tailwind CSS.",
    data: {
      missing: ["tailwindcss"],
      url: `https://tailwindcss.com/docs/installation/${guide}`,
    },
  });
});

test("names the packages of the monorepo with Tailwind CSS", () => {
  using folder = createFolder();
  const write = (path: string, dependencies: Record<string, string>) =>
    folder.write(`${path}/package.json`, JSON.stringify({ dependencies }));
  folder.write("package.json", "{}");
  folder.write("pnpm-workspace.yaml", "packages:\n  - apps/*\n");
  write("apps/web", { react: "19", next: "16" });
  write("apps/admin", { react: "19", tailwindcss: "4.3.3" });
  write("packages/ui", { react: "19", tailwindcss: "4.3.3" });
  // Our files cannot go into a package without React.
  write("packages/config", { tailwindcss: "4.3.3" });
  const project = readProject(join(folder.path, "apps/web"));
  if (!project.ok) throw new Error(project.message);
  expect(checkRequirements(project.value, requires)).toMatchObject({
    message: "This project has no Tailwind CSS.",
    data: { packages: ["../admin", "../../packages/ui"] },
  });
});

test("names all that is missing", () => {
  using folder = createFolder();
  const project = setDependencies(folder, {});
  expect(checkRequirements(project, requires)).toMatchObject({
    message: "This project has no React and no Tailwind CSS.",
    data: { missing: ["react", "tailwindcss"] },
  });
});

test("without the versions of the server, only checks what is missing", () => {
  using folder = createFolder();
  const check = (dependencies: Record<string, string>) =>
    checkRequirements(setDependencies(folder, dependencies), anyRequirements);
  const old = { react: "18", tailwindcss: "^3.4.0" };
  expect(check(old)).toEqual({ ok: true, value: {} });
  expect(check({ react: "19" })).toMatchObject({
    data: { missing: ["tailwindcss"] },
  });
  installPackage(folder, "react", "0.0.0-experimental-f1ecf82b-20241025");
  expect(check({ ...old, react: "experimental" })).toEqual({
    ok: true,
    value: {},
  });
});

test("a version that only another package brought must be new enough", () => {
  using folder = createFolder();
  installPackage(folder, "tailwindcss", "4.2.0");
  const project = setDependencies(folder, { react: "19" });
  expect(checkRequirements(project, requires)).toEqual({
    ok: true,
    value: { tailwindcss: ">=4.3.3" },
  });
});

test("an old React is an error, and other old packages are not", () => {
  using folder = createFolder();
  const dependencies = { react: "19", tailwindcss: "~4.2.0" };
  const project = setDependencies(folder, dependencies);
  expect(checkRequirements(project, requires)).toEqual({
    ok: true,
    value: { tailwindcss: ">=4.3.3" },
  });
  const oldProject = setDependencies(folder, { ...dependencies, react: "18" });
  expect(checkRequirements(oldProject, requires)).toEqual({
    ok: false,
    code: "REQUIREMENT",
    message: "The React of this project is too old. Our files need >=19.",
    data: { missing: ["react"] },
  });
});

test("an older major version of Tailwind CSS is an error", () => {
  using folder = createFolder();
  const dependencies = { react: "19", tailwindcss: "^3.4.0" };
  const project = setDependencies(folder, dependencies);
  expect(checkRequirements(project, requires)).toEqual({
    ok: false,
    code: "REQUIREMENT",
    message:
      "The Tailwind CSS of this project is too old. Our files need >=4.3.3.",
    data: {
      missing: ["tailwindcss"],
      url: "https://tailwindcss.com/docs/upgrade-guide",
    },
  });
});
