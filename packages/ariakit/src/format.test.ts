import { execFile } from "node:child_process";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, test } from "vitest";
import { findFormatters, findFormatterTitles } from "./format.ts";
import {
  createFormatProject,
  getFakePrettier,
} from "./test-utils/format-project.ts";

const path = "src/components/ui/button.tsx";

const code = `import { size } from "./size";
import { button } from "./button.styles";

export const text = "button";
`;

/** The formatter Oxfmt is only the given program. */
function createFakeProgram(program: string) {
  return createFormatProject({
    "package.json": { devDependencies: { oxfmt: "*" } },
    "node_modules/oxfmt/package.json": { bin: "./index.js" },
    "node_modules/oxfmt/index.js": program,
  });
}

/** The formatter Prettier has only the given function. */
function createFakePrettier(format: string) {
  return createFormatProject({
    "package.json": { devDependencies: { prettier: "*" } },
    ...getFakePrettier(format),
  });
}

function isRunning(pid = "") {
  try {
    return process.kill(Number(pid), 0);
  } catch {
    return false;
  }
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
  expect(findFormatterTitles(site)).toEqual(["Prettier"]);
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
  const site = join(home.path, "site");
  expect(findFormatters(site)).toEqual([]);
  expect(findFormatterTitles(site)).toEqual([]);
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
])("returns nothing when a program $problem", async ({ program }) => {
  using project = createFakeProgram(program);
  const formatter = getFormatter(project.path, "oxfmt", 1000);
  // More than a pipe holds, so a program that does not read it closes it.
  const text = code.repeat(10_000);
  expect(await formatter.format(path, text)).toBeUndefined();
});

test("rejects when the signal aborts, and stops the program", async () => {
  using project = createFakeProgram("setInterval(() => {}, 1000)");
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
  using project = createFakeProgram(`
    const start = Date.now();
    setTimeout(() => console.log(start + " " + Date.now()), 200);
  `);
  const formatter = getFormatter(project.path, "oxfmt");
  const outputs = await Promise.all(
    Array.from({ length: 10 }, (_, i) => formatter.format(path, `${i}`)),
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

test("Prettier formats all texts in one process", async () => {
  // It says which process it is, and never works at two texts.
  using project = createFakePrettier(`async (text) => {
    if (/\\d/.test(text)) return text;
    if (globalThis.isBusy) return "busy";
    globalThis.isBusy = true;
    await new Promise((resolve) => setTimeout(resolve, 10));
    globalThis.isBusy = false;
    return text + process.pid;
  }`);
  const formatter = getFormatter(project.path, "prettier");
  const outputs = await Promise.all(
    ["a", "b", "c"].map((text) => formatter.format(path, text)),
  );
  const pid = outputs[0]?.slice(1);
  expect(pid).toMatch(/^\d+$/);
  expect(outputs).toEqual([`a${pid}`, `b${pid}`, `c${pid}`]);
  // It ends by itself, because an MCP server can stay for days.
  await expect.poll(() => isRunning(pid), { timeout: 5_000 }).toBe(false);
  const output = await formatter.format(path, "d");
  expect(output).toMatch(/^d\d+$/);
  expect(output).not.toBe(`d${pid}`);
});

test("a message from a plugin is no answer", async () => {
  // As `node --watch` does with the variable of its child processes.
  using project = createFakePrettier(`async (text) => {
    process.send({ "watch:require": ["/a.js"] });
    process.send(null);
    process.send({ text: "other" });
    return text + "!";
  }`);
  const formatter = getFormatter(project.path, "prettier");
  const outputs = await Promise.all(
    ["a", "b", "c"].map((text) => formatter.format(path, text)),
  );
  expect(outputs).toEqual(["a!!", "b!!", "c!!"]);
});

test("a text that ends the process of Prettier does not stop the others", async () => {
  using project = createFakePrettier(
    `(text) => text === "a" ? process.exit(1) : text`,
  );
  const formatter = getFormatter(project.path, "prettier");
  const outputs = await Promise.all(
    ["a", "b", "a", "c"].map((text) => formatter.format(path, text)),
  );
  expect(outputs).toEqual([undefined, "b", undefined, "c"]);
});

test("waits only one time for a Prettier that never ends", async () => {
  using project = createFakePrettier(`(text) => {
    require("node:fs").appendFileSync("started", text + process.pid + " ");
    for (;;);
  }`);
  const formatter = getFormatter(project.path, "prettier", 1000);
  const outputs = await Promise.all(
    ["a", "b"].map((text) => formatter.format(path, text)),
  );
  expect(outputs).toEqual([undefined, undefined]);
  const [started = "", ...others] = project.read().started?.split(" ") ?? [];
  expect(others).toEqual([""]);
  await expect.poll(() => isRunning(started.slice(1))).toBe(false);
});

test("rejects when the signal aborts, and stops Prettier", async () => {
  using project = createFakePrettier(`() => {
    require("node:fs").writeFileSync("started", String(process.pid));
    for (;;);
  }`);
  const controller = new AbortController();
  const { signal } = controller;
  const [formatter] = findFormatters(project.path, { signal });
  const results = ["a", "b"].map(async (text) => formatter?.format(path, text));
  const settled = Promise.allSettled(results);
  await expect.poll(() => project.read().started).toBeTruthy();
  const reason = new Error("Stopped");
  controller.abort(reason);
  expect(await settled).toEqual([
    { status: "rejected", reason },
    { status: "rejected", reason },
  ]);
  await expect.poll(() => isRunning(project.read().started)).toBe(false);
});

test.each([
  { version: "2.8.8", result: "formatted" },
  { version: "3.0.0", result: "text" },
])(
  "Prettier $version reads its own files with ignored paths",
  async ({ version, result }) => {
    using project = createFakePrettier(`() => "formatted";
      exports.version = "${version}";
      exports.getFileInfo = async (_path, { ignorePath }) => ({
        ignored: ignorePath === ".gitignore",
      })`);
    const { format } = getFormatter(project.path, "prettier");
    expect(await format(path, "text")).toBe(result);
  },
);

test("the program ends directly after the last text", async () => {
  // A plugin can also keep the other process open.
  using project = createFakePrettier(`() => {
    setInterval(() => {}, 1_000);
    return String(process.pid);
  }`);
  const url = new URL("./format.ts", import.meta.url).href;
  const script = `
    import { findFormatters } from ${JSON.stringify(url)};
    const [formatter] = findFormatters(process.cwd());
    const text = await formatter.format("a.ts", "text");
    const time = performance.now();
    process.on("exit", () => {
      console.log(text, performance.now() - time < 500);
    });
  `;
  const args = ["--input-type=module", "-e", script];
  const { stdout } = await promisify(execFile)(process.execPath, args, {
    cwd: project.path,
  });
  const [pid, isFast] = stdout.trim().split(" ");
  expect(isFast).toBe("true");
  // The system can keep the number of the process for some seconds.
  await expect.poll(() => isRunning(pid), { timeout: 10_000 }).toBe(false);
});

test("Prettier has a form with two runs and one with one run", async () => {
  using project = createFakePrettier(`(text) => {
    require("node:fs").appendFileSync("runs", text + ";");
    return text.replace(/  /, " ");
  }`);
  const formatters = findFormatters(project.path);
  const texts = formatters.map(({ format }) => format(path, "a   b"));
  expect(await Promise.all(texts)).toEqual(["a b", "a  b"]);
  // Both of them use the same first run.
  expect(project.read().runs).toBe("a   b;a  b;");
});

test("returns nothing when Prettier is broken", async () => {
  using project = createFakePrettier(`}`);
  const formatter = getFormatter(project.path, "prettier");
  expect(await formatter.format(path, code)).toBeUndefined();
});

test("Prettier reads the same files as its command", async () => {
  using project = createFormatProject(
    {
      "package.json": { devDependencies: { prettier: "*" } },
      ".editorconfig": "root = true\n[*]\nindent_style = tab\n",
      ".prettierignore": "src/ignored.ts\n",
      ".gitignore": "dist\n",
    },
    ["prettier"],
  );
  const formatter = getFormatter(project.path, "prettier");
  const text = "if (a) {\n  b();\n}\n";
  const formatted = "if (a) {\n\tb();\n}\n";
  expect(await formatter.format("src/a.ts", text)).toBe(formatted);
  expect(await formatter.format("src/ignored.ts", text)).toBe(text);
  expect(await formatter.format("dist/a.ts", text)).toBe(text);
});
