import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import { isRecord } from "./ci.ts";

interface ReleaseConfig {
  /** The version of `packages/ariakit`. */
  version: string;
  /** The `ignore` list of Changesets. */
  ignore: string[];
  /** The build script of the repository. */
  build: string;
  /** The text of each changeset. */
  changesets: Record<string, string>;
}

function getProblems({ version, ignore, build, changesets }: ReleaseConfig) {
  const problems: string[] = [];
  const isIgnored = ignore.includes("ariakit");
  if (!isIgnored && version.includes("-")) {
    problems.push(`Changesets would publish ${version} with the tag latest`);
  }
  // The beta job publishes only betas.
  if (isIgnored && !version.includes("-beta.")) {
    problems.push(`Nothing would publish ${version}`);
  }
  if (!/ -F "?ariakit"? /.test(build)) {
    problems.push("The build of the repository leaves out ariakit");
  }
  for (const [file, text] of Object.entries(changesets)) {
    const [, packages = ""] = text.split(/^---$/m);
    if (isIgnored && /^\s*["']?ariakit["']?\s*:/m.test(packages)) {
      problems.push(`${file} would stop all releases, because of ariakit`);
    }
  }
  return problems;
}

const changeset = `---\n"@ariakit/react": patch\n---\n\nariakit: Fixed a bug.\n`;

const config: ReleaseConfig = {
  version: "3.0.0-beta.1",
  ignore: ["ariakit"],
  build: `pnpm -F "@ariakit/*" -F ariakit run build`,
  changesets: { "react.md": changeset },
};

test("accepts a beta that Changesets ignores", () => {
  expect(getProblems(config)).toEqual([]);
});

test.for(["3.0.0-beta.1", "3.0.0-rc.1"])(
  "finds that Changesets would publish %s",
  (version) => {
    const ignore = ["@ariakit/ui"];
    expect(getProblems({ ...config, version, ignore })).toEqual([
      `Changesets would publish ${version} with the tag latest`,
    ]);
  },
);

test.for(["3.0.0", "3.0.0-rc.1"])(
  "finds that nothing would publish %s",
  (version) => {
    expect(getProblems({ ...config, version })).toEqual([
      `Nothing would publish ${version}`,
    ]);
  },
);

test("finds a build without the package", () => {
  const build = `pnpm -F "@ariakit/*" run build`;
  expect(getProblems({ ...config, build })).toEqual([
    "The build of the repository leaves out ariakit",
  ]);
});

test.for([`"ariakit": minor`, `'ariakit': minor`, `ariakit: minor`])(
  "finds a changeset with %s",
  (line) => {
    const changesets = {
      "cli.md": `---\n${line}\n---\n\nAdded a command.\n`,
      "both.md": `---\n"@ariakit/react": patch\n${line}\n---\n\nText.\n`,
    };
    expect(getProblems({ ...config, changesets })).toEqual([
      "cli.md would stop all releases, because of ariakit",
      "both.md would stop all releases, because of ariakit",
    ]);
  },
);

test("accepts a stable version that Changesets releases", () => {
  const changesets = { "cli.md": `---\n"ariakit": minor\n---\n\nText.\n` };
  const stable = { ...config, version: "3.0.0", ignore: [], changesets };
  expect(getProblems(stable)).toEqual([]);
});

function readRecord(path: string) {
  const json: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isRecord(json)) throw new Error(`${path} has no object`);
  return json;
}

test("the repository can release", () => {
  const root = resolve(import.meta.dirname, "../../..");
  const { version } = readRecord(join(root, "packages/ariakit/package.json"));
  const { ignore } = readRecord(join(root, ".changeset/config.json"));
  const { scripts } = readRecord(join(root, "package.json"));
  const files = readdirSync(join(root, ".changeset")).filter((file) => {
    return file.endsWith(".md") && file !== "README.md";
  });
  const problems = getProblems({
    version: String(version),
    ignore: Array.isArray(ignore) ? ignore.map(String) : [],
    build: isRecord(scripts) ? String(scripts.build) : "",
    changesets: Object.fromEntries(
      files.map((file) => {
        return [file, readFileSync(join(root, ".changeset", file), "utf8")];
      }),
    ),
  });
  expect(problems).toEqual([]);
});
