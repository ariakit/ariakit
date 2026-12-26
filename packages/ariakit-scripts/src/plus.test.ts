import {
  chmodSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { getPlusUrl, getRecordedCommit } from "./plus-git.ts";
import { createLogFilter, runWithLogFilter } from "./plus-log.ts";
import { createRepositories, getExample } from "./plus.test-helper.ts";
import {
  checkStagedFiles,
  mergeMain,
  removePlus,
  revertCommit,
  setUpPlus,
} from "./plus.ts";

// Each test runs many commands of Git.
vi.setConfig({ testTimeout: 60_000 });

afterEach(() => {
  vi.unstubAllEnvs();
});

test("gets the private files on the branch of the checkout", () => {
  const { root, plus, git, firstCommit } = createRepositories();
  expect(setUpPlus(root)).toBe(true);
  expect(existsSync(join(plus, "recipes/steps/index.react.tsx"))).toBe(true);
  expect(git(plus, "rev-parse", "HEAD")).toBe(firstCommit);
  // Without a branch here, there is none in the private folder.
  expect(git(plus, "branch", "--show-current")).toBe("");
  git(root, "switch", "--quiet", "--create", "my-change");
  expect(setUpPlus(root)).toBe(true);
  expect(git(plus, "branch", "--show-current")).toBe("my-change");
  expect(git(root, "status", "--porcelain")).toBe("");
});

test("leaves the folder empty without access", () => {
  const { root, plus, git } = createRepositories();
  const origin = "git@github.com:ariakit/ariakit.git";
  git(root, "remote", "set-url", "origin", origin);
  // GitHub answers this for a private repository.
  const answer = "echo 'ERROR: Repository not found.' >&2; exit 1 #";
  vi.stubEnv("GIT_SSH_COMMAND", answer);
  expect(setUpPlus(root)).toBe(false);
  expect(readdirSync(plus)).toEqual([]);
  // Another problem is no missing access.
  vi.stubEnv("GIT_SSH_COMMAND", "echo 'Network is unreachable' >&2; exit 1 #");
  expect(() => setUpPlus(root)).toThrow("Network is unreachable");
});

test.each([
  [
    "https://github.com/ariakit/ariakit.git",
    "https://github.com/ariakit/plus.git",
  ],
  ["https://github.com/ariakit/ariakit", "https://github.com/ariakit/plus.git"],
  ["git@github.com:ariakit/ariakit.git", "git@github.com:ariakit/plus.git"],
  [
    "http://proxy@127.0.0.1:4000/git/ariakit/ariakit",
    "http://proxy@127.0.0.1:4000/git/ariakit/plus.git",
  ],
])("finds the private repository next to %s", (origin, url) => {
  const { root, git } = createRepositories();
  git(root, "remote", "set-url", "origin", origin);
  expect(getPlusUrl(root)).toBe(url);
});

test("keeps private commits when somebody removes the worktree", () => {
  const { dir, root, git, write, commit } = createRepositories();
  const worktree = join(dir, "worktree");
  const add = () =>
    git(root, "worktree", "add", "--quiet", "-B", "my-change", worktree);
  add();
  setUpPlus(worktree);
  const plus = join(worktree, "app/src/plus");
  write(join(plus, "recipes/new/index.react.tsx"), getExample("new"));
  const plusCommit = commit(plus, "Add the new example");
  commit(worktree, "Record it");
  git(root, "worktree", "remove", "--force", worktree);

  git(root, "worktree", "add", "--quiet", worktree, "my-change");
  setUpPlus(worktree);
  expect(git(plus, "rev-parse", "HEAD")).toBe(plusCommit);
  expect(git(plus, "branch", "--show-current")).toBe("my-change");
});

test("keeps commits and changes that somebody made without a branch", () => {
  const { root, plus, git, write, commit } = createRepositories();
  setUpPlus(root);
  write(join(plus, "recipes/new/index.react.tsx"), getExample("new"));
  const plusCommit = commit(plus, "Add the new example");
  write(join(plus, "license.md"), "Changed\n");
  git(root, "switch", "--quiet", "--create", "my-change");
  setUpPlus(root);
  expect(git(plus, "branch", "--show-current")).toBe("my-change");
  expect(git(plus, "rev-parse", "HEAD")).toBe(plusCommit);
  expect(readFileSync(join(plus, "license.md"), "utf8")).toBe("Changed\n");
});

test("never leaves a commit that is on no branch", () => {
  const { root, plus, git, write, commit } = createRepositories();
  const plusError = "has a commit that is on no branch";
  git(root, "switch", "--quiet", "--create", "old");
  setUpPlus(root);
  // On main and without a branch, the folder has no branch either.
  git(root, "switch", "--quiet", "--detach", "main");
  setUpPlus(root);
  git(plus, "switch", "--quiet", "--detach");
  write(join(plus, "recipes/new/index.react.tsx"), getExample("new"));
  const plusCommit = commit(plus, "Add the new example");
  expect(() => setUpPlus(root)).toThrow(plusError);
  // The private folder has this branch already.
  git(root, "switch", "--quiet", "old");
  expect(() => setUpPlus(root)).toThrow(plusError);
  expect(() => removePlus(root)).toThrow(plusError);
  expect(git(plus, "rev-parse", "HEAD")).toBe(plusCommit);
  git(plus, "switch", "--quiet", "--create", "new");
  setUpPlus(root);
  expect(git(plus, "branch", "--show-current")).toBe("old");
  expect(git(plus, "rev-parse", "new")).toBe(plusCommit);
});

test("never leaves a commit when main has a newer number", () => {
  const { root, plus, git, write, commit } = createRepositories();
  setUpPlus(root);
  write(join(plus, "recipes/one/index.react.tsx"), getExample("one"));
  commit(plus, "Add one");
  git(plus, "push", "--quiet", "origin", "HEAD:refs/heads/one");
  commit(root, "Record it");
  git(plus, "switch", "--quiet", "--detach", "HEAD^");
  write(join(plus, "recipes/two/index.react.tsx"), getExample("two"));
  commit(plus, "Add two");
  git(root, "switch", "--quiet", "--create", "my-change");
  // The index records the first commit, and the folder has the second one.
  expect(() => setUpPlus(root)).toThrow("has a commit that is on no branch");
});

test("removes the folder, and keeps its branches", () => {
  const { dir, root, git, write, commit } = createRepositories();
  const worktree = join(dir, "worktree");
  git(root, "worktree", "add", "--quiet", "-b", "my-change", worktree);
  setUpPlus(worktree);
  const plus = join(worktree, "app/src/plus");
  write(join(plus, "license.md"), "Changed\n");
  expect(() => removePlus(worktree)).toThrow("Commit your changes");
  const plusCommit = commit(plus, "Change the license");
  commit(worktree, "Record it");
  removePlus(worktree);
  expect(readdirSync(plus)).toEqual([]);
  expect(git(worktree, "status", "--porcelain")).toBe("");
  // Git refuses this without "--force" when a submodule has files.
  git(root, "worktree", "remove", worktree);
  git(root, "worktree", "add", "--quiet", worktree, "my-change");
  setUpPlus(worktree);
  expect(git(plus, "rev-parse", "HEAD")).toBe(plusCommit);
});

test("says which worktree has the private branch", () => {
  const { dir, root, git } = createRepositories();
  const worktree = join(dir, "worktree");
  git(root, "switch", "--quiet", "--create", "one");
  setUpPlus(root);
  git(root, "switch", "--quiet", "main");
  git(root, "worktree", "add", "--quiet", worktree, "one");
  expect(() => setUpPlus(worktree)).toThrow(
    'Another worktree has this private branch. Run "pnpm plus" there first.',
  );
  setUpPlus(root);
  expect(setUpPlus(worktree)).toBe(true);
});

test("follows the public checkout to another branch", () => {
  const { root, plus, git, write, commit, firstCommit } = createRepositories();
  git(root, "switch", "--quiet", "--create", "one");
  setUpPlus(root);
  write(join(plus, "recipes/one/index.react.tsx"), getExample("one"));
  const plusCommit = commit(plus, "Add one");
  commit(root, "Record it");
  git(root, "switch", "--quiet", "--create", "two", "main");
  setUpPlus(root);
  expect(git(plus, "rev-parse", "HEAD")).toBe(firstCommit);
  git(root, "switch", "--quiet", "one");
  setUpPlus(root);
  expect(git(plus, "rev-parse", "HEAD")).toBe(plusCommit);
  expect(git(root, "status", "--porcelain")).toBe("");
});

test("does not hide files that are in no repository", () => {
  const { root, plus, write } = createRepositories();
  write(join(plus, "new.tsx"), "");
  expect(() => setUpPlus(root)).toThrow("Move them away first: new.tsx");
});

test("stops at a conflict, and goes on after its solution", () => {
  const { root, plus, git, write, commit } = createRepositories();
  const change = (branch: string) => {
    git(root, "switch", "--quiet", "--create", branch, "origin/main");
    setUpPlus(root);
    write(join(plus, "recipes/steps/index.react.tsx"), getExample(branch));
    commit(plus, `Change it on ${branch}`);
    write(join(root, "button.tsx"), `export const button = "${branch}";\n`);
    commit(root, `Change both on ${branch}`);
    git(root, "push", "--quiet", "--set-upstream", "origin", branch);
  };
  change("one");
  change("two");
  git(root, "push", "--quiet", "origin", "one:main");

  expect(() => mergeMain(root)).toThrow("Solve the conflicts in app/src/plus");
  write(join(plus, "recipes/steps/index.react.tsx"), getExample("both"));
  const plusCommit = commit(plus, "Merge main");
  // The number is right already, so only the public file is left.
  expect(() => mergeMain(root)).toThrow(/run "git commit":\nbutton\.tsx$/);
  write(join(root, "button.tsx"), `export const button = "both";\n`);
  commit(root, "Merge main");
  expect(getRecordedCommit(root, "HEAD")).toBe(plusCommit);
  expect(git(root, "status", "--porcelain")).toBe("");
});

test("records the newest number when somebody merged main by hand", () => {
  const { root, plus, git, write, commit } = createRepositories();
  const add = (name: string) => {
    git(root, "switch", "--quiet", "--create", name, "origin/main");
    setUpPlus(root);
    write(join(plus, `recipes/${name}/index.react.tsx`), getExample(name));
    commit(plus, `Add ${name}`);
    return commit(root, `Record ${name}`);
  };
  add("one");
  git(root, "push", "--quiet", "--set-upstream", "origin", "one");
  git(root, "push", "--quiet", "origin", "one:main");
  git(root, "switch", "--quiet", "--create", "two", "main");
  setUpPlus(root);
  write(join(plus, "recipes/two/index.react.tsx"), getExample("two"));
  commit(plus, "Add two");
  commit(root, "Record two");
  git(root, "fetch", "--quiet", "origin");
  expect(() => git(root, "merge", "--quiet", "origin/main")).toThrow();
  git(root, "add", "app/src/plus");
  git(root, "commit", "--quiet", "--no-edit");

  mergeMain(root);
  expect(git(root, "status", "--porcelain")).toBe("");
  const files = ["one", "two"].map((name) =>
    existsSync(join(plus, `recipes/${name}/index.react.tsx`)),
  );
  expect(files).toEqual([true, true]);
  expect(getRecordedCommit(root, "HEAD")).toBe(git(plus, "rev-parse", "HEAD"));
});

test("commits nothing when Git refuses the public part", () => {
  const { root, plus, git, write, commit } = createRepositories();
  git(root, "switch", "--quiet", "--create", "remove");
  setUpPlus(root);
  write(join(plus, "recipes/new/index.react.tsx"), getExample("new"));
  const plusCommit = commit(plus, "Add the new example");
  git(root, "rm", "--quiet", "button.tsx");
  const removed = commit(root, "Remove the button");
  const head = git(root, "rev-parse", "HEAD");
  // Git does not write over a file that it does not know.
  write(join(root, "button.tsx"), "untracked\n");
  expect(() => revertCommit(root, removed)).toThrow(
    "Git stopped, and committed nothing",
  );
  expect(git(root, "rev-parse", "HEAD")).toBe(head);
  expect(git(plus, "rev-parse", "HEAD")).toBe(plusCommit);
  expect(readFileSync(join(root, "button.tsx"), "utf8")).toBe("untracked\n");
  // It works after the file is away.
  rmSync(join(root, "button.tsx"));
  revertCommit(root, removed);
  expect(existsSync(join(root, "button.tsx"))).toBe(true);
  expect(git(root, "status", "--porcelain")).toBe("");
});

test("brings in main without the private files when nobody needs them", () => {
  const { root, plus, git, write, commit } = createRepositories();
  git(root, "switch", "--quiet", "--create", "public");
  write(join(root, "link.tsx"), "export const link = 1;\n");
  commit(root, "Add the link");
  git(root, "switch", "--quiet", "--detach", "origin/main");
  setUpPlus(root);
  write(join(plus, "recipes/new/index.react.tsx"), getExample("new"));
  const plusCommit = commit(plus, "Add the new example");
  git(plus, "push", "--quiet", "origin", "HEAD:refs/heads/new");
  commit(root, "Record it");
  git(root, "push", "--quiet", "origin", "HEAD:main");

  // Another person has the branch, and no access.
  git(
    root,
    "remote",
    "set-url",
    "origin",
    git(root, "remote", "get-url", "origin"),
  );
  const clone = join(root, "../clone");
  git(
    root,
    "clone",
    "--quiet",
    git(root, "remote", "get-url", "origin"),
    clone,
  );
  git(clone, "fetch", "--quiet", root, "public:public");
  git(clone, "switch", "--quiet", "public");
  vi.stubEnv("GIT_ALLOW_PROTOCOL", "file");
  mergeMain(clone);
  expect(getRecordedCommit(clone, "HEAD")).toBe(plusCommit);
  expect(readdirSync(join(clone, "app/src/plus"))).toEqual([]);
  expect(existsSync(join(clone, "link.tsx"))).toBe(true);
});

test("reverts a commit whose private part changes nothing", () => {
  const { root, plus, git, write, commit, squash } = createRepositories();
  git(root, "switch", "--quiet", "--create", "my-change");
  setUpPlus(root);
  const example = join(plus, "recipes/steps/index.react.tsx");
  write(example, getExample("second"));
  commit(plus, "Update the steps");
  write(example, getExample("first"));
  commit(plus, "Restore the steps");
  write(join(root, "button.tsx"), "export const button = 2;\n");
  commit(root, "Update the button");
  git(root, "push", "--quiet", "--set-upstream", "origin", "my-change");
  const merged = squash("my-change");

  git(root, "switch", "--quiet", "--create", "my-revert");
  revertCommit(root, merged);
  expect(git(root, "show", "HEAD:button.tsx")).toContain("button = 1");
  expect(git(root, "status", "--porcelain")).toBe("");
});

test("asks for the history that a clone does not have", () => {
  const { dir, root, publicOrigin, git, write, commit } = createRepositories();
  git(root, "switch", "--quiet", "--create", "my-change");
  write(join(root, "link.tsx"), "export const link = 1;\n");
  commit(root, "Add the link");
  git(root, "push", "--quiet", "origin", "my-change");
  git(root, "switch", "--quiet", "main");
  write(join(root, "button.tsx"), "export const button = 2;\n");
  commit(root, "Update the button");
  git(root, "push", "--quiet", "origin", "main");

  // A cloud session can start with the last commit of its branch only.
  const clone = join(dir, "clone");
  const url = `file://${publicOrigin}`;
  const args = ["--quiet", "--depth=1", "--branch=my-change"];
  git(dir, "clone", ...args, url, clone);
  const message = 'run "git fetch --unshallow"';
  expect(() => mergeMain(clone)).toThrow(message);
  expect(() => revertCommit(clone, "HEAD")).toThrow(message);
  git(clone, "fetch", "--quiet", "--unshallow");
  mergeMain(clone);
  expect(existsSync(join(clone, "link.tsx"))).toBe(true);
  expect(git(clone, "show", "HEAD:button.tsx")).toContain("button = 2");
});

test("asks for a clean checkout and a branch first", () => {
  const { root, plus, git, write } = createRepositories();
  expect(() => mergeMain(root)).toThrow("Create a branch first");
  git(root, "switch", "--quiet", "--create", "my-change");
  setUpPlus(root);
  write(join(plus, "license.md"), "Changed\n");
  expect(() => revertCommit(root, "HEAD")).toThrow(
    "Commit your changes in app/src/plus first",
  );
});

test("stops a commit with a private file, also in a worktree", () => {
  const { dir, root, git, write, commit } = createRepositories();
  const hook = join(root, ".git/hooks/pre-commit");
  const script = join(import.meta.dirname, "plus.ts");
  write(hook, `#!/bin/sh\nexec "${process.execPath}" "${script}" check\n`);
  chmodSync(hook, 0o755);
  // Git tells a hook in a worktree which repository it is for.
  const worktree = join(dir, "worktree");
  git(root, "worktree", "add", "--quiet", "-b", "one", worktree);
  git(root, "switch", "--quiet", "--create", "two");
  for (const checkout of [root, worktree]) {
    const copy = join(checkout, "copy of it.tsx");
    setUpPlus(checkout);
    write(copy, getExample("first"));
    expect(() => commit(checkout, "Copy a file")).toThrow("copy of it.tsx");
    rmSync(copy);
    git(checkout, "add", "--all");
    // A private example can have a copy of a public file.
    const plus = join(checkout, "app/src/plus");
    const publicFile = readFileSync(join(checkout, ".gitmodules"), "utf8");
    write(join(plus, "copy.txt"), publicFile);
    commit(plus, "Copy a public file");
    write(join(checkout, "public.txt"), publicFile);
    commit(checkout, "Record it");
  }
});

// Lefthook stages the changes of the formatter only after its last job.
test("stops a commit whose files become private ones in the hook", () => {
  const { root, git, write } = createRepositories();
  setUpPlus(root);
  const copies = ["copy of it.tsx", "código.tsx"];
  for (const name of [...copies, "public.tsx", "deleted.tsx"]) {
    write(join(root, name), `${getExample("first")}\n// ${name}\n`);
  }
  // The text of a link is only the path of its file.
  symlinkSync("copy of it.tsx", join(root, "link.tsx"));
  git(root, "add", "--all");
  rmSync(join(root, "deleted.tsx"));
  checkStagedFiles(root);
  for (const name of copies) {
    write(join(root, name), getExample("first"));
  }
  expect(() => checkStagedFiles(root)).toThrow(
    /Unstage them:\ncopy of it\.tsx\ncódigo\.tsx$/,
  );
  // The commit gets the staged text, also when the folder has no file.
  git(root, "add", "--all");
  for (const name of copies) {
    rmSync(join(root, name));
  }
  expect(() => checkStagedFiles(root)).toThrow("copy of it.tsx");
});

test("stops a commit with the private work of another branch", () => {
  const { root, plus, git, write, commit } = createRepositories();
  git(root, "switch", "--quiet", "--create", "one");
  setUpPlus(root);
  write(join(plus, "recipes/one/index.react.tsx"), getExample("one"));
  commit(plus, "Add one");
  git(root, "switch", "--quiet", "--create", "two");
  git(root, "add", "--all");
  expect(() => checkStagedFiles(root)).toThrow(
    "app/src/plus is on the branch one, and this checkout is on two",
  );
  git(root, "restore", "--staged", "app/src/plus");
  setUpPlus(root);
  expect(git(plus, "branch", "--show-current")).toBe("two");
  checkStagedFiles(root);
  // A merge of main by hand has the number of main.
  git(root, "switch", "--quiet", "one");
  setUpPlus(root);
  commit(root, "Record one");
  git(root, "switch", "--quiet", "--create", "three", "main");
  git(root, "merge", "--quiet", "--no-commit", "--no-ff", "one");
  checkStagedFiles(root);
});

test("hides the private lines of a log", () => {
  const { root, plus, git, write } = createRepositories();
  git(root, "switch", "--quiet", "--create", "my-change");
  setUpPlus(root);
  write(
    join(root, "app/src/recipes/free/index.react.tsx"),
    "export default function Example() {\n",
  );
  const saved = `import { Button } from "../../components/button.tsx";`;
  write(
    join(root, "app/.cli-version/plus/steps.json"),
    JSON.stringify({ "examples/steps.tsx": `${saved}\n` }),
  );
  const filter = createLogFilter(root);
  const hidden = "[a line of a Plus example]";
  const code = `  return <p className="flex gap-4">The first example</p>;`;
  // Playwright, Vitest with colors, and Oxlint.
  expect(filter(`> 3 | ${code}`)).toBe(hidden);
  expect(
    filter(
      `   \u001b[90m  3|\u001b[39m   \u001b[35mreturn\u001b[39m ${code.trim().slice(7)}`,
    ),
  ).toBe(hidden);
  expect(filter(` 3 │ ${code}`)).toBe(hidden);
  // A tool can cut the line off.
  expect(filter(`  3| ${code.slice(0, 40)}…`)).toBe(hidden);
  // An annotation of GitHub.
  expect(filter(`::error file=a.ts::Failed%0A> 3 | ${code}%0A    |  ^`)).toBe(
    `::error file=a.ts::Failed%0A${hidden}%0A    |  ^`,
  );
  // An annotation has another text for the percent sign.
  const part = `  const width = "w-[50%] of the first example";`;
  write(
    join(plus, "recipes/steps/width.ts"),
    `${part}\n"A text of its own",\n`,
  );
  // Two style recipes can have the same line of CSS.
  write(
    join(root, "packages/ariakit-ui/src/styles/box.css"),
    "  display: inline-block;\n",
  );
  write(
    join(plus, "ui/styles/steps.css"),
    "  display: inline-block;\n  --steps-size: 2rem;\n",
  );
  const filterAgain = createLogFilter(root);
  const escaped = part.replaceAll("%", "%25");
  expect(filterAgain(`::error::Failed%0A 1 | ${escaped}`)).toBe(
    `::error::Failed%0A${hidden}`,
  );
  expect(filterAgain(`  2 | "A text of its own",`)).toBe(hidden);
  expect(filterAgain("  1 |   --steps-size: 2rem;")).toBe(hidden);
  const freeCss = "  1 |   display: inline-block;";
  expect(filterAgain(freeCss)).toBe(freeCss);
  // A free example has this line too.
  const free = "  2 | export default function Example() {";
  expect(filter(free)).toBe(free);
  // The code of a version for the CLI.
  expect(filter(`  1 | ${saved}`)).toBe(hidden);
  // The difference of two texts in a failed test.
  expect(filter(`-   "${code.trim()}",`)).toBe(hidden);
  expect(filter("expected 1 to be 2")).toBe("expected 1 to be 2");
  expect(filter("")).toBe("");
});

test("runs a command of CI, and passes on its result", async () => {
  const { root } = createRepositories();
  const write = vi.spyOn(process.stdout, "write").mockReturnValue(true);
  onTestFinished(() => write.mockRestore());
  const code = `console.log("one"); process.stdout.write("two"); process.exitCode = 3;`;
  const command = [process.execPath, "--eval", code];
  expect(await runWithLogFilter(root, command)).toBe(3);
  expect(write.mock.calls.map(([text]) => text)).toEqual(["one\n", "two\n"]);
  // A program that stays must not keep the job.
  const start = Date.now();
  expect(await runWithLogFilter(root, ["sh", "-c", "sleep 30 & exit 0"])).toBe(
    0,
  );
  expect(Date.now() - start).toBeLessThan(20_000);
});
