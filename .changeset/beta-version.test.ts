import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "vitest";
import config from "./config.json" with { type: "json" };

const program = resolve(
  import.meta.dirname,
  "../node_modules/@changesets/cli/bin.js",
);

interface CreateRepositoryParams {
  version: string;
  isPrivate?: boolean;
}

/** A small repository with our settings, the CLI, and one other package. */
function createRepository({ version, isPrivate }: CreateRepositoryParams) {
  const folder = mkdtempDisposableSync(join(tmpdir(), "changesets-beta-"));
  const packages = [
    { name: "ariakit", version, private: isPrivate },
    { name: "@ariakit/react", version: "0.4.20" },
  ];
  const write = (file: string, content: unknown) => {
    const path = join(folder.path, file);
    mkdirSync(dirname(path), { recursive: true });
    const isText = typeof content === "string";
    writeFileSync(path, isText ? content : JSON.stringify(content));
  };
  const read = (file: string) => readFileSync(join(folder.path, file), "utf8");
  write("package.json", { name: "root", private: true, type: "module" });
  write("pnpm-workspace.yaml", "packages:\n  - packages/**\n");
  for (const packageJson of packages) {
    write(`packages/${packageJson.name}/package.json`, packageJson);
  }
  // Changesets refuses the name of a package that is not there.
  const ignore = config.ignore.filter((name) =>
    packages.some((packageJson) => packageJson.name === name),
  );
  write(".changeset/config.json", { ...config, ignore });
  copyFileSync(
    join(import.meta.dirname, "changelog.ts"),
    join(folder.path, ".changeset/changelog.ts"),
  );
  return {
    /** Runs the version step with one changeset, and returns the versions. */
    release: (changeset: Record<string, string>) => {
      const lines = Object.entries(changeset).map(
        ([name, type]) => `"${name}": ${type}`,
      );
      const text = `---\n${lines.join("\n")}\n---\n\nChanged a thing.\n`;
      write(".changeset/300-thing.md", text);
      execFileSync(process.execPath, [program, "version"], {
        cwd: folder.path,
        stdio: "pipe",
      });
      return packages.map(
        ({ name }) =>
          JSON.parse(read(`packages/${name}/package.json`)).version as string,
      );
    },
    read,
    [Symbol.dispose]: () => folder.remove(),
  };
}

// These tests fail when an update of Changesets breaks our patch of
// `@changesets/assemble-release-plan`.

test("patch and minor changesets make the next beta", () => {
  using repository = createRepository({ version: "3.0.0-beta.1" });
  const { release, read } = repository;
  const react = "@ariakit/react";
  expect(release({ ariakit: "patch", [react]: "patch" })).toEqual([
    "3.0.0-beta.2",
    "0.4.21",
  ]);
  expect(release({ ariakit: "minor", [react]: "minor" })).toEqual([
    "3.0.0-beta.3",
    "0.5.0",
  ]);
  expect(read("packages/ariakit/CHANGELOG.md")).toMatchInlineSnapshot(`
    "# ariakit

    ## 3.0.0-beta.3

    - Changed a thing.

    ## 3.0.0-beta.2

    - Changed a thing.
    "
  `);
});

test("a major changeset ends the beta", () => {
  using repository = createRepository({ version: "3.0.0-beta.3" });
  const { release } = repository;
  expect(release({ ariakit: "major" })).toEqual(["3.0.0", "0.4.20"]);
  expect(release({ ariakit: "minor" })).toEqual(["3.1.0", "0.4.20"]);
});

// Without `privatePackages` in our settings, a changeset for a private package
// that is not in `ignore` would stop the releases of all packages.
test("a changeset for a private package does not stop the others", () => {
  using repository = createRepository({
    version: "3.0.0-beta.0",
    isPrivate: true,
  });
  const { release, read } = repository;
  const changeset = { ariakit: "patch", "@ariakit/react": "patch" };
  expect(release(changeset)).toEqual(["3.0.0-beta.1", "0.4.21"]);
  expect(() => read(".changeset/300-thing.md")).toThrow("ENOENT");
});
