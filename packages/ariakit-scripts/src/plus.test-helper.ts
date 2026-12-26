import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { onTestFinished } from "vitest";
import type { PlusAccess } from "./plus-ci.ts";
import { PLUS_DIR } from "./plus-git.ts";

/**
 * Creates the public and the private repository, and a clone of the public one.
 * The private one has one example, and the public one records its commit.
 */
export function createRepositories() {
  const dir = mkdtempSync(join(tmpdir(), "ariakit-plus-test-"));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  // Without the settings of the person, such as the signature of commits.
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: join(dir, "gitconfig"),
    GIT_CONFIG_NOSYSTEM: "1",
  };
  writeFileSync(
    env.GIT_CONFIG_GLOBAL,
    '[user]\n\tname = Ada\n\temail = ada@example.com\n[init]\n\tdefaultBranch = main\n[protocol "file"]\n\tallow = always\n[uploadpack]\n\tallowAnySHA1InWant = true\n',
  );
  const previous = process.env.GIT_CONFIG_GLOBAL;
  process.env.GIT_CONFIG_GLOBAL = env.GIT_CONFIG_GLOBAL;
  onTestFinished(() => {
    if (previous == null) {
      delete process.env.GIT_CONFIG_GLOBAL;
    } else {
      process.env.GIT_CONFIG_GLOBAL = previous;
    }
  });
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  const write = (path: string, content: string) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  };
  const commit = (cwd: string, message: string) => {
    git(cwd, "add", "--all");
    git(cwd, "commit", "--quiet", "--message", message);
    return git(cwd, "rev-parse", "HEAD");
  };

  const origin = join(dir, "origin");
  const publicOrigin = join(origin, "ariakit.git");
  const plusOrigin = join(origin, "plus.git");
  git(dir, "init", "--quiet", "--bare", publicOrigin);
  git(dir, "init", "--quiet", "--bare", plusOrigin);

  const seed = join(dir, "seed");
  git(dir, "clone", "--quiet", plusOrigin, seed);
  write(join(seed, "license.md"), "Ariakit Plus License\n");
  write(join(seed, "recipes/steps/index.react.tsx"), getExample("first"));
  const firstCommit = commit(seed, "Add the steps");
  git(seed, "push", "--quiet", "origin", "main");

  const root = join(dir, "ariakit");
  git(dir, "clone", "--quiet", publicOrigin, root);
  write(join(root, "button.tsx"), "export const button = 1;\n");
  write(
    join(root, ".gitmodules"),
    `[submodule "${PLUS_DIR}"]\n\tpath = ${PLUS_DIR}\n\turl = ../plus.git\n\tupdate = none\n`,
  );
  const entry = `160000,${firstCommit},${PLUS_DIR}`;
  git(root, "add", "--all");
  git(root, "update-index", "--add", "--cacheinfo", entry);
  git(root, "commit", "--quiet", "--message", "Add the button");
  git(root, "push", "--quiet", "origin", "main");
  mkdirSync(join(root, PLUS_DIR), { recursive: true });

  const access: PlusAccess = {
    url: plusOrigin,
    env: {},
    [Symbol.dispose]() {},
  };

  /** Merges a branch as GitHub does it, with one commit for all of it. */
  const squash = (branch: string) => {
    git(root, "fetch", "--quiet", "origin");
    git(root, "switch", "--quiet", "--detach", "origin/main");
    git(root, "merge", "--quiet", "--squash", `origin/${branch}`);
    git(root, "commit", "--quiet", "--message", `Merge ${branch}`);
    git(root, "push", "--quiet", "origin", "HEAD:main");
    git(root, "fetch", "--quiet", "origin");
    return git(root, "rev-parse", "HEAD");
  };

  /** Checks out the commit that GitHub makes for the tests of a branch. */
  const checkOutMerge = (branch: string) => {
    git(root, "fetch", "--quiet", "origin");
    git(root, "switch", "--quiet", "--detach", "origin/main");
    git(root, "merge", "--quiet", "--no-ff", "--no-edit", `origin/${branch}`);
  };

  return {
    dir,
    root,
    plus: join(root, PLUS_DIR),
    publicOrigin,
    plusOrigin,
    access,
    firstCommit,
    git,
    write,
    commit,
    squash,
    checkOutMerge,
  };
}

/** The code of a made-up example, long enough to be more than a tiny file. */
export function getExample(name: string) {
  return `// The ${name} made-up example, whose text is not in another file.
export default function Example() {
  return <p className="flex gap-4">The ${name} example</p>;
}
`;
}
