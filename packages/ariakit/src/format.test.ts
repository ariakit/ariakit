import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { findFormatters } from "./format.ts";
import { createFormatProject } from "./test-utils/format-project.ts";

const path = "src/components/ui/button.tsx";

const code = `import { size } from "./size";
import { button } from "./button.styles";

export const text = "button";
`;

/** A formatter that is only the given program. */
function createFakeProject(program: string) {
  return createFormatProject({
    "package.json": { devDependencies: { prettier: "*" } },
    "node_modules/prettier/package.json": { bin: "./index.js" },
    "node_modules/prettier/index.js": program,
  });
}

function getFormatter(project: string, name: string, timeout?: number) {
  const formatters = findFormatters(project, { timeout });
  const formatter = formatters.find((formatter) => formatter.name === name);
  if (!formatter) throw new Error(`The project has no ${name}`);
  return formatter;
}

test.each([
  {
    name: "prettier",
    packageName: "prettier",
    options: {
      ".prettierrc": {
        semi: false,
        overrides: [
          { files: "src/components/ui/*", options: { singleQuote: true } },
        ],
      },
    },
    result: `import { size } from './size'
import { button } from './button.styles'

export const text = 'button'
`,
  },
  {
    name: "oxfmt",
    packageName: "oxfmt",
    options: { ".oxfmtrc.json": { semi: false, singleQuote: true } },
    result: `import { size } from './size'
import { button } from './button.styles'

export const text = 'button'
`,
  },
  {
    name: "biome format",
    packageName: "@biomejs/biome",
    options: {
      "biome.json": {
        javascript: { formatter: { semicolons: "asNeeded" } },
      },
    },
    result: `import { size } from "./size"
import { button } from "./button.styles"

export const text = "button"
`,
  },
  {
    name: "biome check",
    packageName: "@biomejs/biome",
    options: {
      "biome.json": {
        javascript: { formatter: { semicolons: "asNeeded" } },
      },
    },
    result: `import { button } from "./button.styles"
import { size } from "./size"

export const text = "button"
`,
  },
])(
  "$name uses the options of the project and changes no file",
  async ({ name, packageName, options, result }) => {
    using project = createFormatProject(
      {
        "package.json": { devDependencies: { [packageName]: "*" } },
        [path]: "// The file in the project",
        ...options,
      },
      [packageName],
    );
    const before = project.read();
    const formatter = getFormatter(project.path, name);
    expect(await formatter.format(path, code)).toBe(result);
    // Such as a new file of ours.
    const newPath = path.replace("button", "new-button");
    expect(await formatter.format(newPath, code)).toBe(result);
    expect(project.read()).toEqual(before);
  },
);

test("only biome check has another way for the code of a person", async () => {
  using project = createFormatProject(
    {
      "package.json": {
        devDependencies: { prettier: "*", oxfmt: "*", "@biomejs/biome": "*" },
      },
    },
    ["prettier", "oxfmt", "@biomejs/biome"],
  );
  const formatters = findFormatters(project.path);
  expect(
    formatters.filter(({ formatOnly }) => formatOnly).map(({ name }) => name),
  ).toEqual(["biome check"]);

  const formatter = getFormatter(project.path, "biome check");
  const unfixed = `${code}export const isOpen = function () { return !!!text; };\n`;
  const result = await formatter.format(path, unfixed);
  expect(result).toContain("export const isOpen = () => !text;");
  const formatted = await formatter.formatOnly?.(path, unfixed);
  expect(formatted).toBe(`import { button } from "./button.styles";
import { size } from "./size";

export const text = "button";
export const isOpen = function () {
\treturn !!!text;
};
`);
});

test("finds only a formatter that the project names", () => {
  using project = createFormatProject(
    {
      "package.json": {
        dependencies: { oxfmt: "*" },
        // Not installed.
        devDependencies: { "@biomejs/biome": "*" },
      },
    },
    // Another package can bring Prettier.
    ["prettier", "oxfmt"],
  );
  expect(findFormatters(project.path).map(({ name }) => name)).toEqual([
    "oxfmt",
  ]);
});

test("reads a package.json with a byte order mark", () => {
  const text = JSON.stringify({ devDependencies: { prettier: "*" } });
  using project = createFormatProject({ "package.json": `\uFEFF${text}` }, [
    "prettier",
  ]);
  getFormatter(project.path, "prettier");
});

test("finds no formatter without a package.json that it can read", () => {
  using project = createFormatProject({ "package.json": "{" }, ["prettier"]);
  expect(findFormatters(project.path)).toEqual([]);
  expect(findFormatters(join(project.path, "missing"))).toEqual([]);
});

test("finds the formatter of a monorepo and runs it in the root", async () => {
  using project = createFormatProject(
    {
      "package.json": { devDependencies: { prettier: "*" } },
      "pnpm-lock.yaml": "",
      ".prettierrc": { semi: false },
      // Prettier reads this file only from the folder where it runs.
      ".prettierignore": "apps/site/src/ignored\n",
      "apps/site/package.json": { dependencies: { react: "*" } },
    },
    ["prettier"],
  );
  const site = join(project.path, "apps/site");
  const formatter = getFormatter(site, "prettier");
  expect(await formatter.format("src/a.ts", "a( );\n")).toBe("a()\n");
  expect(await formatter.format("src/ignored/a.ts", "a( );\n")).toBe("a( );\n");
});

test("finds a formatter that npm installed in the root of a monorepo", () => {
  using project = createFormatProject(
    { "site/package.json": { devDependencies: { prettier: "*" } } },
    ["prettier"],
  );
  getFormatter(join(project.path, "site"), "prettier");
});

test("finds the options of a monorepo for a link to a project", async () => {
  using project = createFormatProject(
    {
      "repo/package.json": { devDependencies: { prettier: "*" } },
      "repo/pnpm-lock.yaml": "",
      "repo/.prettierrc": { semi: false },
      "repo/site/package.json": {},
    },
    ["prettier"],
  );
  const link = join(project.path, "site");
  symlinkSync(join(project.path, "repo/site"), link, "junction");
  const { format } = getFormatter(link, "prettier");
  expect(await format("src/a.ts", "a( );\n")).toBe("a()\n");
});

test("finds no formatter in a folder around the repository", () => {
  using home = createFormatProject(
    {
      "package.json": { devDependencies: { prettier: "*" } },
      "site/package.json": { dependencies: { react: "*" } },
      "site/pnpm-lock.yaml": "",
    },
    ["prettier"],
  );
  expect(findFormatters(join(home.path, "site"))).toEqual([]);
});

test("returns nothing for a text that the formatter cannot read", async () => {
  using project = createFormatProject(
    { "package.json": { devDependencies: { prettier: "*" } } },
    ["prettier"],
  );
  const formatter = getFormatter(project.path, "prettier");
  expect(await formatter.format(path, "export const = {")).toBeUndefined();
  expect(await formatter.format(path, code)).toBe(code);
});

test.each([
  { problem: "fails after a text", program: "console.log(1); process.exit(1)" },
  { problem: "prints nothing", program: "process.stdin.resume()" },
  { problem: "ends before it reads the text", program: "process.exit(1)" },
  {
    problem: "never ends",
    program: "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)",
  },
])("returns nothing when a formatter $problem", async ({ program }) => {
  using project = createFakeProject(program);
  const formatter = getFormatter(project.path, "prettier", 1000);
  // More than a pipe holds, so a program that does not read it closes it.
  const text = code.repeat(10_000);
  expect(await formatter.format(path, text)).toBeUndefined();
});

test("rejects when the signal aborts", async () => {
  using project = createFakeProject("setInterval(() => {}, 1000)");
  const controller = new AbortController();
  const [formatter] = findFormatters(project.path, {
    signal: controller.signal,
  });
  const reason = new Error("Stopped");
  setTimeout(() => controller.abort(reason), 100);
  await expect(formatter?.format(path, code)).rejects.toBe(reason);
  await expect(formatter?.format(path, code)).rejects.toBe(reason);
});

test("runs at most four processes at the same time", async () => {
  // Each process says when it started and when it ended.
  using project = createFakeProject(`
    const start = Date.now();
    setTimeout(() => console.log(start + " " + Date.now()), 200);
  `);
  const formatter = getFormatter(project.path, "prettier");
  const outputs = await Promise.all(
    Array.from({ length: 10 }, () => formatter.format(path, code)),
  );
  const runs = outputs.map((output = "") => output.trim().split(" "));
  expect(runs.flat()).toHaveLength(20);
  const counts = runs.map(
    ([start = ""]) =>
      runs.filter(([from = "", to = ""]) => from <= start && start < to).length,
  );
  expect(Math.max(...counts)).toBeGreaterThan(1);
  expect(Math.max(...counts)).toBeLessThanOrEqual(4);
});
