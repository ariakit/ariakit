import { expect, test } from "vitest";
import { quote } from "../next-steps.ts";
import { getVersion } from "../test-utils/fixtures.ts";
import { runProgram } from "../test-utils/program.ts";
import { createFolder, createProject } from "../test-utils/project.ts";
import { startSignedInServer } from "../test-utils/sign-in.ts";

test("docs prints an example with the imports that add would write", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const { exitCode, stdout, stderr } = await runProgram(["docs", "dialog"], {
    cwd: project.path,
  });
  expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
  expect(stdout).toMatch(/^# Dialog\n\nA dialog that asks/);
  expect(stdout).toContain(`## Source

### src/components/dialog-example.tsx

\`\`\`tsx
import { Button } from "./ui/button.tsx";
`);
  expect(stdout.slice(stdout.indexOf("## Components")))
    .toBe(`## Components of the source

- ui/button
- ui/dialog

## Packages of the source

- @ariakit/react@^0.4.45
- clava@^0.7.5

---

Copy this example with: npx ariakit@latest add dialog

Or read it, write your own code, and add only its UI components with: npx ariakit@latest add ui/button ui/dialog
`);
});

test("docs follows the folders and the imports of the project", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("next-src");
  const buttonStyles = `import { cv } from "clava";\n`;
  const config = {
    format: 1,
    version: "2026-12-15",
    css: "src/app/globals.css",
    earlier: [],
    folders: {
      examples: "src/examples",
      components: "src/ui",
      styles: "src/styles",
      utils: "src/lib",
    },
    endings: "remove",
    useClient: true,
    files: ["components/button.styles.ts", "components/button.tsx"],
  };
  project.write("ariakit.json", JSON.stringify(config));
  project.write("src/ui/button.styles.ts", buttonStyles);
  // The person changed the import to an alias.
  project.write(
    "src/ui/button.tsx",
    `import { button } from "@/ui/button.styles";\n`,
  );
  const options = { cwd: project.path };
  const { stdout } = await runProgram(["docs", "dialog"], options);
  expect(stdout).toContain(`### src/examples/dialog-example.tsx

\`\`\`tsx
"use client";

import { Button } from "@/ui/button";
`);

  // The import of a package is no alias for ours.
  const dependencies = { react: "19.2.0", "@acme/ui": "1.0.0" };
  project.write("package.json", JSON.stringify({ dependencies }));
  project.write(
    "src/ui/button.tsx",
    `import { button } from "@acme/ui/button.styles";\n`,
  );
  const second = await runProgram(["docs", "dialog"], options);
  expect(second.stdout).toContain(`import { Button } from "../ui/button";`);
});

test("docs prints the code of a component without its stylesheet", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  const { stdout } = await runProgram(["docs", "ui/button"], {
    cwd: folder.path,
  });
  const paths = [...stdout.matchAll(/^### (.+)$/gm)].map(([, path]) => path);
  expect(paths).toEqual([
    "src/components/ui/button.styles.ts",
    "src/components/ui/button.tsx",
  ]);
  expect(stdout).toContain(`import { button } from "./button.styles";`);
  expect(stdout).toMatch(/\nAdd it with: npx ariakit@latest add ui\/button\n$/);
});

test("docs of a Plus example has no source", async () => {
  await using context = await startSignedInServer();
  using folder = createFolder();
  const options = { cwd: folder.path };
  const free = await runProgram(["docs", "dialog/wizard"], options);
  expect(free.exitCode).toBe(0);
  expect(free.stdout).toContain(
    "The source of this example needs Ariakit Plus.",
  );
  expect(free.stdout).not.toContain("## Source");
  expect(free.stdout).toContain("add ui/button ui/dialog");
  context.server.plus = true;
  const plus = await runProgram(["docs", "dialog/wizard"], options);
  expect(plus.stdout).toContain("### src/components/dialog-wizard-example.tsx");
});

test("docs says why an example is only to read", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  const { stdout } = await runProgram(["docs", "tabs/nextjs"], {
    cwd: folder.path,
  });
  const reason =
    "This example is a folder of pages, so read it and write your own.";
  expect(stdout.endsWith(`\n---\n\n${reason}\n`)).toBe(true);
  const list = await runProgram(["list", "tabs"], { cwd: folder.path });
  expect(list.stdout).toContain(`\n    ${reason}\n`);
});

test("docs says that a name is newer than the project", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const folder = "src/components/ui";
  const config = {
    format: 1,
    version: "2026-12-01",
    css: "src/index.css",
    earlier: [],
    folders: {
      examples: "src/components",
      components: folder,
      styles: folder,
      utils: `${folder}/utils`,
    },
    endings: "keep",
    useClient: false,
    files: [],
  };
  project.write("ariakit.json", JSON.stringify(config));
  const options = { cwd: project.path };
  expect(await runProgram(["docs", "ui/button-group"], options)).toEqual({
    exitCode: 2,
    stdout: "",
    stderr: `error: Only the version 2026-12-15 or a newer one has ui/button-group.
To update the project, run: npx ariakit@latest update
Then run the command again.
`,
  });
  const { stdout } = await runProgram(["docs", "ui/button"], options);
  expect(
    stdout.endsWith(
      "\n\nThis project has the version 2026-12-01. The newest version is 2026-12-15. Get it with: npx ariakit@latest update\n",
    ),
  ).toBe(true);
});

test("docs needs a name", async () => {
  const { exitCode, stderr } = await runProgram(["docs"]);
  expect(exitCode).toBe(1);
  expect(stderr).toBe(
    "error: missing required argument 'name'\nFor help, run: npx ariakit@latest docs --help\n",
  );
});

test("docs names the example when its files come with no component", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const args = ["docs", "code-block", "--cwd", project.path];
  const { stdout } = await runProgram(args);
  expect(
    stdout.endsWith(
      `Read this, and write your own code. Add the files that it uses with: npx ariakit@latest add code-block --cwd ${quote(project.path)}\n`,
    ),
  ).toBe(true);
});

test("docs of an example without components names none", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  const { stdout } = await runProgram(["docs", "navigation"], {
    cwd: folder.path,
  });
  expect(stdout).not.toContain("## Components of");
  expect(
    stdout.endsWith(`
---

Copy this example with: npx ariakit@latest add navigation

Or read it, and write your own code.
`),
  ).toBe(true);
});

test("docs takes a title and a link", async () => {
  await using context = await startSignedInServer();
  using folder = createFolder();
  const options = { cwd: folder.path };
  const link = `${context.server.url}/react/recipes/dialog/#side-sheet`;
  for (const name of ["UI/Button", link]) {
    const result = await runProgram(["docs", name], options);
    expect(result).toMatchObject({ exitCode: 0, stderr: "" });
  }
  expect(context.getRequests()).toEqual([
    "GET /api/cli/v1/docs?name=ui%2Fbutton",
    "GET /api/cli/v1/docs?name=dialog%2Fside-sheet",
  ]);
});

test("--json has the source as add would write it", async () => {
  await using context = await startSignedInServer();
  using project = createProject("next-src");
  const options = { cwd: project.path };
  const { exitCode, stdout } = await runProgram(
    ["docs", "dialog", "--json"],
    options,
  );
  expect(exitCode).toBe(0);
  const { manifest, docs } = getVersion("2026-12-15");
  const { value, ...result } = JSON.parse(stdout);
  expect(result).toEqual({ ok: true });
  // The names are for the programs of other people, so they must stay.
  const example = "src/components/dialog-example.tsx";
  expect(value).toEqual({
    version: "2026-12-15",
    latest: "2026-12-15",
    name: "dialog",
    docs: docs.dialog,
    source: { [example]: expect.stringMatching(/^"use client";\n/) },
    components: ["ui/button", "ui/dialog"],
    packages: expect.objectContaining({
      "@ariakit/react": manifest.packages["@ariakit/react"],
    }),
  });
  expect(context.server.requests).toHaveLength(1);

  const add = await runProgram(["add", "dialog", "--no-install"], options);
  expect(add).toMatchObject({ exitCode: 0, stderr: "" });
  expect(project.read(example)).toBe(value.source[example]);
});

test("--json has no source for a Plus example without Plus", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  const { exitCode, stdout } = await runProgram(
    ["docs", "dialog/wizard", "--json"],
    { cwd: folder.path },
  );
  expect(exitCode).toBe(0);
  expect(JSON.parse(stdout)).toMatchObject({
    ok: true,
    value: { name: "dialog/wizard", source: null },
  });
});
