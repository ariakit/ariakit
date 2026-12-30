import { expect, test } from "vitest";
import packageJson from "../../../package.json" with { type: "json" };

// The release publishes what this script built. Without the CLI in it, npm gets
// a package without its code.
test("the build of the repository has the CLI", () => {
  expect(packageJson.scripts.build).toMatch(/ -F ariakit /);
});
