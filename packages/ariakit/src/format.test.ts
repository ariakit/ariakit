import { execFile } from "node:child_process";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, test } from "vitest";
import { findFormatters, findFormatterTitles, findLinters } from "./format.ts";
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

/**
 * `no-debugger` only has a suggestion, and for Oxlint also
 * `no-extra-boolean-cast`. The command `--fix` uses none of them.
 */
const lintRules = {
  "no-extra-boolean-cast": "error",
  "no-debugger": "error",
  "no-var": "error",
  curly: "error",
};

const badCode = `export function f(a) {
  debugger;
  var b = a;
  if (!!b) return "ü";
  if (a) if (b) return a;
}
`;

// The inner braces need a second run.
const bracedCode = badCode
  .replace('return "ü";', '{return "ü";}')
  .replace("if (b) return a;", "{if (b) {return a;}}");

test.each([
  {
    title: "ESLint",
    packageName: "eslint",
    goodCode: bracedCode.replace("var b", "let b").replace("!!b", "b"),
    options: {
      "eslint.config.mjs": `export default [
        { rules: ${JSON.stringify(lintRules)} },
        { ignores: ["src/other/**"] },
      ];`,
    },
  },
  {
    title: "Oxlint",
    packageName: "oxlint",
    goodCode: bracedCode.replace("var b", "const b"),
    options: {
      ".oxlintrc.json": {
        categories: { correctness: "off" },
        rules: lintRules,
        ignorePatterns: ["src/other/**"],
      },
    },
  },
])(
  "$title fixes texts that are not on the disk, and changes no file",
  async ({ title, packageName, goodCode, options }) => {
    using project = createFormatProject(
      {
        "package.json": { devDependencies: { [packageName]: "*" } },
        ...options,
      },
      [packageName],
    );
    const before = project.read();
    const [linter] = findLinters(project.path);
    expect(linter?.title).toBe(title);
    expect(await linter?.fix("src/a.js", badCode)).toBe(goodCode);
    expect(await linter?.fixWithTypes("src/a.js", badCode)).toBe(goodCode);
    expect(await linter?.fix("src/a.js", goodCode)).toBe(goodCode);
    expect(await linter?.fix("src/other/a.js", badCode)).toBe(badCode);
    const css = "a{color:red}";
    expect(await linter?.fix("src/a.css", css)).toBe(css);
    expect(project.read()).toEqual(before);
  },
);

test("ESLint cannot fix a text that it cannot read", async () => {
  using project = createFormatProject(
    {
      "package.json": { devDependencies: { eslint: "*" } },
      "eslint.config.mjs": "export default [{ rules: { curly: 'error' } }];",
    },
    ["eslint"],
  );
  const [linter] = findLinters(project.path);
  expect(await linter?.fix("a.js", "if (a")).toBeUndefined();
});

test("ESLint leaves out the types for a new file", async () => {
  // As the parser of typescript-eslint, also when no rule needs the types.
  const config = `
    import { existsSync } from "node:fs";
    import { createRequire } from "node:module";
    const require = createRequire(import.meta.url);
    const espree = createRequire(require.resolve("eslint"))("espree");
    const parser = {
      parseForESLint(code, options) {
        const { projectService, filePath } = options;
        if (projectService && !existsSync(filePath)) throw new Error("No");
        return { ast: espree.parse(code, options) };
      },
    };
    const parserOptions = { projectService: true };
    export default [{
      languageOptions: { parser, parserOptions },
      rules: { "no-var": "error" },
    }];
  `;
  using project = createFormatProject(
    {
      "package.json": { devDependencies: { eslint: "*" } },
      "eslint.config.mjs": config,
    },
    ["eslint"],
  );
  const [linter] = findLinters(project.path);
  expect(await linter?.fix("a.js", "var a;")).toBe("let a;");
  expect(await linter?.fixWithTypes("a.js", "var a;")).toBeUndefined();
});

test("finds both linters in the root of a monorepo", async () => {
  const ignores = ["packages/app/src/other.js"];
  using repository = createFormatProject(
    {
      ".git/HEAD": "",
      "package.json": { devDependencies: { eslint: "*", oxlint: "*" } },
      "eslint.config.mjs": `export default [
        { rules: { curly: "error" } },
        { ignores: ${JSON.stringify(ignores)} },
      ];`,
      ".oxlintrc.json": {
        categories: { correctness: "off" },
        rules: { curly: "error" },
        ignorePatterns: ignores,
      },
      "packages/app/package.json": {},
    },
    ["eslint", "oxlint"],
  );
  const linters = findLinters(join(repository.path, "packages/app"));
  // Oxlint is faster, so it is first.
  expect(linters.map(({ title }) => title)).toEqual(["Oxlint", "ESLint"]);
  for (const { fix } of linters) {
    expect(await fix("src/a.js", "if (a) b;")).toBe("if (a) {b;}");
    expect(await fix("src/other.js", "if (a) b;")).toBe("if (a) b;");
  }
});

test("ESLint leaves out the rules with types for a new file", async () => {
  // As a real one, it fails for a file that is not on the disk. Not each plugin
  // says that a rule needs types.
  const plugin = `
    import { existsSync } from "node:fs";
    const rule = {
      meta: { fixable: "code" },
      create: (context) => ({
        Program(node) {
          if (!existsSync(context.filename)) throw new Error("Not found");
          if (context.sourceCode.text.startsWith("// types")) return;
          const fix = (fixer) => fixer.insertTextBefore(node, "// types\\n");
          context.report({ node, message: "types", fix });
        },
      }),
    };
    export default [{
      plugins: { "@a/b": { rules: { types: rule } } },
      rules: { "@a/b/types": "error", "no-var": "error" },
    }];
  `;
  using project = createFormatProject(
    {
      "package.json": { devDependencies: { eslint: "*" } },
      "eslint.config.mjs": plugin,
      "old.js": "",
    },
    ["eslint"],
  );
  const [linter] = findLinters(project.path);
  const text = "var a = 1;\na;\n";
  const fixed = "let a = 1;\na;\n";
  expect(await linter?.fix("new.js", text)).toBe(fixed);
  expect(await linter?.fixWithTypes("new.js", text)).toBeUndefined();
  expect(await linter?.fix("old.js", text)).toBe(fixed);
  expect(await linter?.fixWithTypes("old.js", text)).toBe(`// types\n${fixed}`);
});

test("ESLint uses the form of the options that the project has", async () => {
  // As version 8, where the class of the package knows only the old form. The
  // command, and so `loadESLint`, takes the form that the project has.
  const getPackage = (configType: string, option: string) => `
    class ESLint {
      static configType = "${configType}";
      constructor({ overrideConfig = {} }) {
        const { rules, ...options } = overrideConfig;
        this.rules = rules;
        this.keys = Object.keys(options);
        this.isBroken = this.keys.some((key) => key !== "${option}");
      }
      async calculateConfigForFile() {
        const parserOptions = { project: "tsconfig.json" };
        return ${option === "parserOptions" ? "{ parserOptions }" : "{ languageOptions: { parserOptions } }"};
      }
      async lintText(text) {
        if (this.isBroken) throw new Error("Unexpected property");
        if (!this.keys.length) throw new Error("No types");
        if (this.rules["a/b"] !== 0) {
          throw new Error("Error while loading rule 'a/b': It needs types");
        }
        return [{ output: text + ";", fatalErrorCount: 0 }];
      }
    }
    exports.ESLint = class { constructor() { throw new Error("Old"); } };
    exports.loadESLint = async () => ESLint;
  `;
  for (const [configType, option] of [
    ["eslintrc", "parserOptions"],
    ["flat", "languageOptions"],
  ] as const) {
    using project = createFormatProject({
      "package.json": { devDependencies: { eslint: "*" } },
      "node_modules/eslint/package.json": { main: "./index.js" },
      "node_modules/eslint/index.js": getPackage(configType, option),
    });
    const [linter] = findLinters(project.path);
    expect(await linter?.fix("a.ts", "a")).toBe("a;");
    expect(await linter?.fix("b.ts", "b")).toBe("b;");
    // Only the new form can name other files than scripts.
    const css = configType === "flat" ? "c {};" : "c {}";
    expect(await linter?.fix("c.css", "c {}")).toBe(css);
  }
});

test("a program that always ends does not start for each text", async () => {
  using project = createFormatProject({
    "package.json": { devDependencies: { eslint: "*" } },
    "node_modules/eslint/package.json": { main: "./index.js" },
    "node_modules/eslint/index.js": `
      require("node:fs").appendFileSync("starts", "a");
      exports.ESLint = class {
        async calculateConfigForFile() {}
        async lintText(text) {
          if (text === "ok") return [{ output: "fixed", fatalErrorCount: 0 }];
          process.exit(1);
        }
      };
    `,
  });
  const [linter] = findLinters(project.path);
  const fix = async (count: number) => {
    for (let i = 0; i < count; i++) {
      expect(await linter?.fix(`${i}.js`, "a")).toBeUndefined();
    }
  };
  await fix(2);
  // It works for this text, so it can start again.
  expect(await linter?.fix("ok.js", "ok")).toBe("fixed");
  await fix(6);
  expect(project.read().starts).toHaveLength(5);
});

test.each(["eslint", "oxlint"])(
  "returns nothing when %s is broken",
  async (name) => {
    using project = createFormatProject({
      "package.json": { devDependencies: { [name]: "*" } },
      [`node_modules/${name}/package.json`]: { bin: "./index.js" },
      [`node_modules/${name}/index.js`]: "throw new Error('No')",
    });
    const [linter] = findLinters(project.path);
    expect(await linter?.fix("a.js", "a")).toBeUndefined();
    expect(await linter?.fix("b.js", "b")).toBeUndefined();
  },
);
