import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { checkPlusChange, fetchPlusFiles, mergePlusChange } from "./plus-ci.ts";
import { getRecordedCommit } from "./plus-git.ts";
import { createRepositories, getExample } from "./plus.test-helper.ts";
import { mergeMain, revertCommit, setUpPlus } from "./plus.ts";

// Each test runs many commands of Git.
vi.setConfig({ testTimeout: 60_000 });

type Repositories = ReturnType<typeof createRepositories>;

/** Changes both parts on a new branch, as a person does it, with one push. */
function pushChange(repositories: Repositories, branch: string, name = branch) {
  const { root, plus, git, write, commit } = repositories;
  git(root, "fetch", "--quiet", "origin");
  git(root, "switch", "--quiet", "--create", branch, "origin/main");
  setUpPlus(root);
  write(join(plus, `recipes/steps/${name}/index.react.tsx`), getExample(name));
  const plusCommit = commit(plus, `Add ${name}`);
  write(join(root, `${name}.tsx`), `export const name = "${name}";\n`);
  commit(root, `Change ${name}`);
  git(root, "push", "--quiet", "--set-upstream", "origin", branch);
  return plusCommit;
}

function getPlusMain({ dir, plusOrigin, git }: Repositories) {
  return git(dir, "-C", plusOrigin, "rev-parse", "main");
}

function getPlusBranches({ dir, plusOrigin, git }: Repositories) {
  const format = "--format=%(refname:short)";
  return git(dir, "-C", plusOrigin, "branch", format).split("\n");
}

test("one push sends both parts, and the merge moves the private main", () => {
  const repositories = createRepositories();
  const { root, plus, access, firstCommit, checkOutMerge, squash } =
    repositories;
  const plusCommit = pushChange(repositories, "saved");
  expect(getPlusBranches(repositories)).toEqual(["main", "saved"]);

  checkOutMerge("saved");
  expect(checkPlusChange(root, "HEAD", access)).toEqual({
    commit: plusCommit,
    base: firstCommit,
    description: "1 private commit, 1 file",
    url: `https://github.com/ariakit/plus/compare/${firstCommit}...${plusCommit}`,
  });

  squash("saved");
  expect(mergePlusChange(root, access)).toEqual({
    commit: plusCommit,
    isMoved: true,
    deletedBranches: 1,
  });
  expect(getPlusMain(repositories)).toBe(plusCommit);
  expect(getPlusBranches(repositories)).toEqual(["main"]);
  // A second run changes nothing.
  expect(mergePlusChange(root, access)).toEqual({
    commit: plusCommit,
    isMoved: false,
    deletedBranches: 0,
  });
  expect(readFileSync(join(plus, "license.md"), "utf8")).toContain("License");
});

test("the second of two pull requests brings in main, and loses nothing", () => {
  const repositories = createRepositories();
  const { root, plus, access, git, checkOutMerge, squash } = repositories;
  pushChange(repositories, "one");
  pushChange(repositories, "two");
  squash("one");
  mergePlusChange(root, access);

  // GitHub shows a conflict in the number, so nobody can merge it.
  expect(() => checkOutMerge("two")).toThrow();
  git(root, "merge", "--abort");

  git(root, "switch", "--quiet", "two");
  mergeMain(root);
  git(root, "push", "--quiet");
  checkOutMerge("two");
  expect(checkPlusChange(root, "HEAD", access)?.description).toBe(
    "2 private commits, 1 file",
  );
  squash("two");
  expect(mergePlusChange(root, access).isMoved).toBe(true);
  git(root, "switch", "--quiet", "--create", "check", "origin/main");
  setUpPlus(root);
  for (const name of ["one", "two"]) {
    expect(existsSync(join(root, `${name}.tsx`))).toBe(true);
    const file = join(plus, `recipes/steps/${name}/index.react.tsx`);
    expect(existsSync(file)).toBe(true);
  }
});

test("a revert of only the public part stops, and one of both parts works", () => {
  const repositories = createRepositories();
  const { root, plus, access, firstCommit, git, checkOutMerge, squash } =
    repositories;
  const plusCommit = pushChange(repositories, "saved");
  const merged = squash("saved");
  mergePlusChange(root, access);

  // As the button on GitHub does it.
  git(root, "switch", "--quiet", "--create", "half", "origin/main");
  git(root, "revert", "--no-edit", merged);
  expect(getRecordedCommit(root)).toBe(firstCommit);
  git(root, "push", "--quiet", "origin", "half");
  checkOutMerge("half");
  expect(() => checkPlusChange(root, "HEAD", access)).toThrow(
    "pnpm plus revert",
  );

  git(root, "switch", "--quiet", "--create", "whole", "origin/main");
  revertCommit(root, merged);
  git(root, "push", "--quiet", "--set-upstream", "origin", "whole");
  checkOutMerge("whole");
  const change = checkPlusChange(root, "HEAD", access);
  expect(change?.base).toBe(plusCommit);
  squash("whole");
  expect(mergePlusChange(root, access).isMoved).toBe(true);
  const files = git(plus, "ls-tree", "-r", "--name-only", change?.commit ?? "");
  expect(files.split("\n")).toEqual([
    "license.md",
    "recipes/steps/index.react.tsx",
  ]);
});

test("a pull request with no private part passes, also from an old branch", () => {
  const repositories = createRepositories();
  const { root, access, git, write, commit, checkOutMerge, squash } =
    repositories;
  git(root, "switch", "--quiet", "--create", "public", "origin/main");
  write(join(root, "link.tsx"), "export const link = 1;\n");
  commit(root, "Add the link");
  git(root, "push", "--quiet", "origin", "public");
  pushChange(repositories, "saved");
  squash("saved");
  mergePlusChange(root, access);

  checkOutMerge("public");
  expect(checkPlusChange(root, "HEAD", access)).toBeNull();
  // A run without the key, such as the one of a fork, can check this too.
  expect(checkPlusChange(root, "HEAD", null)).toBeNull();
});

test("a change of the private part needs the key", () => {
  const repositories = createRepositories();
  pushChange(repositories, "saved");
  repositories.checkOutMerge("saved");
  expect(() => checkPlusChange(repositories.root, "HEAD", null)).toThrow(
    "no key",
  );
});

test("a private commit that nobody pushed has a clear message", () => {
  const repositories = createRepositories();
  const { root, plus, access, git, write, commit } = repositories;
  git(root, "switch", "--quiet", "--create", "my-change");
  setUpPlus(root);
  write(join(plus, "recipes/new/index.react.tsx"), getExample("new"));
  commit(plus, "Add the new example");
  commit(root, "Record it");
  expect(() => checkPlusChange(root, "HEAD", access)).toThrow(
    "Push the private part first",
  );
});

test("a private example can have a copy of a public file", () => {
  const repositories = createRepositories();
  const { root, plus, access, git, write, commit } = repositories;
  git(root, "switch", "--quiet", "--create", "my-change");
  setUpPlus(root);
  const text = readFileSync(join(root, ".gitmodules"), "utf8");
  write(join(plus, "copy.txt"), text);
  commit(plus, "Copy a public file");
  git(plus, "push", "--quiet", "origin", "my-change");
  commit(root, "Record it");
  expect(checkPlusChange(root, "HEAD", access)?.description).toBe(
    "1 private commit, 1 file",
  );
});

test("a private file cannot land in the public repository", () => {
  const repositories = createRepositories();
  const { root, access, git, write, commit, checkOutMerge } = repositories;
  git(root, "switch", "--quiet", "--create", "copy", "origin/main");
  write(join(root, "app/src/recipes/copy.tsx"), getExample("first"));
  commit(root, "Copy a file");
  git(root, "push", "--quiet", "origin", "copy");
  checkOutMerge("copy");
  const check = () => checkPlusChange(root, "HEAD", access);
  expect(check).toThrow("app/src/recipes/copy.tsx");
  expect(check).not.toThrow("made-up");
});

test("a job gets the files of the recorded commit", () => {
  const repositories = createRepositories();
  const { root, plus, access, git, firstCommit } = repositories;
  git(root, "switch", "--quiet", "--detach", "origin/main");
  expect(fetchPlusFiles(root, access)).toBe(firstCommit);
  expect(existsSync(join(plus, "recipes/steps/index.react.tsx"))).toBe(true);
  // Steps that commit generated files must not see a change.
  expect(git(root, "status", "--porcelain")).toBe("");
  // The last step of actions/checkout fails for a submodule without it.
  expect(git(plus, "config", "--local", "remote.origin.url")).toBe(access.url);
});
