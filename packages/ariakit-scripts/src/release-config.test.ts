import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import rootPackageJson from "../../../package.json" with { type: "json" };
import packageJson from "../../ariakit/package.json" with { type: "json" };

const changesetDir = resolve(import.meta.dirname, "../../../.changeset");

/** Whether the changeset gives `packages/ariakit` a new version. */
function releasesCLI(changeset: string) {
  const [, packages = ""] = changeset.split(/^---$/m);
  return /^\s*["']?ariakit["']?\s*:/m.test(packages);
}

test.for([`"ariakit": patch`, `'ariakit': minor`, `ariakit: major`])(
  "finds a changeset with %s",
  (line) => {
    const both = `---\n"@ariakit/react": patch\n${line}\n---\n\nText.\n`;
    expect(releasesCLI(both)).toBe(true);
    const other = `---\n"@ariakit/react": patch\n---\n\n${line}\n`;
    expect(releasesCLI(other)).toBe(false);
  },
);

// Changesets has no beta for one package. It would turn 3.0.0-beta.1 into
// 3.0.0, so a person raises the version of a beta by hand. To end the beta,
// remove this test and add a changeset.
test.runIf(packageJson.version.includes("-"))(
  "no changeset ends the beta of the CLI",
  () => {
    const files = readdirSync(changesetDir).filter((file) => {
      const text = readFileSync(join(changesetDir, file), "utf8");
      return file.endsWith(".md") && releasesCLI(text);
    });
    expect(files).toEqual([]);
  },
);

// The release publishes what this script built. Without the CLI in it, npm gets
// a package without its code.
test("the build of the repository has the CLI", () => {
  expect(rootPackageJson.scripts.build).toMatch(/ -F ariakit /);
});
