import { expect, test } from "vitest";
import { getInstallCommand } from "./install-command.ts";
import type { InstallCommand } from "./protocol.ts";

const packages = { "@acme/b": "^1.2.0", a: "0.4.5-beta.1", types: ">=6" };

const manifest = {
  files: {
    "components/a.tsx": { packages: ["@acme/b", "a"], devPackages: ["types"] },
  },
};

function getProject(packageManager: InstallCommand["manager"] = "npm") {
  return {
    packageManager,
    hasYarn1: false,
    dependencies: {},
    devPackages: [],
  };
}

function getCommands(result: ReturnType<typeof getInstallCommand>) {
  return result.ok ? result.value?.commands : result;
}

test.each([
  ["npm", "npm install", "npm install --save-dev"],
  ["yarn", "yarn add", "yarn add --dev"],
  ["bun", "bun add", "bun add --dev"],
  [
    "pnpm",
    "pnpm add --ignore-workspace-root-check",
    "pnpm add --ignore-workspace-root-check --save-dev",
  ],
] as const)("%s has one command for each type", (manager, normal, dev) => {
  const project = getProject(manager);
  expect(getInstallCommand({ project, manifest, packages })).toEqual({
    ok: true,
    value: {
      manager,
      commands: [
        `${normal} "@acme/b@^1.2.0" "a@0.4.5-beta.1"`,
        `${dev} "types@^6"`,
      ],
    },
  });
});

test("Yarn 1 can change the root of a workspace too", () => {
  const project = { ...getProject("yarn"), hasYarn1: true };
  const command = getInstallCommand({ project, manifest, packages });
  expect(getCommands(command)).toEqual([
    'yarn add --ignore-workspace-root-check "@acme/b@^1.2.0" "a@0.4.5-beta.1"',
    'yarn add --ignore-workspace-root-check --dev "types@^6"',
  ]);
});

test("a package that no code needs is for the development", () => {
  // Such as when only the root of a monorepo has it, and it is too old.
  const tooOld = { tailwindcss: "^4.3.3" };
  const params = { project: getProject(), manifest, packages: tooOld };
  expect(getCommands(getInstallCommand(params))).toEqual([
    'npm install --save-dev "tailwindcss@^4.3.3"',
  ]);
});

test("a package that the project has stays where it is", () => {
  const project = {
    ...getProject(),
    dependencies: { a: "^0.3.0", types: "^5.0.0" },
    devPackages: ["a"],
  };
  const command = getInstallCommand({ project, manifest, packages });
  expect(getCommands(command)).toEqual([
    'npm install "@acme/b@^1.2.0" "types@^6"',
    'npm install --save-dev "a@0.4.5-beta.1"',
  ]);
});

test("nothing to install has no command", () => {
  const params = { project: getProject(), manifest, packages: {} };
  expect(getInstallCommand(params)).toEqual({ ok: true, value: null });
});

test.each([
  ['a"; echo b; "', "^1.0.0"],
  ["$(echo)", "^1.0.0"],
  ["--global", "^1.0.0"],
  ["../a", "^1.0.0"],
  ["a", "^1.0.0 || $(echo)"],
  ["a", "npm:b@1.0.0"],
  ["a", "https://example.com/a.tgz"],
])("refuses the package %s with %s", (name, range) => {
  const params = { project: getProject(), manifest };
  expect(
    getInstallCommand({ ...params, packages: { [name]: range } }),
  ).toMatchObject({
    ok: false,
    code: "SERVER",
    message: `The server sent a wrong package: ${name}@${range}.`,
  });
});
