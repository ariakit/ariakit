import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import { changeProject } from "./change-project.ts";
import { createFileFormat } from "./format-files.ts";
import { planAdd } from "./plan-add.ts";
import type { PlanAddOptions } from "./plan-add.ts";
import type { Result } from "./protocol.ts";
import { linkFormatter } from "./test-utils/format-project.ts";
import { createProject, readAll } from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";
import { startSignedInServer } from "./test-utils/sign-in.ts";
import { addFakePrettier } from "./test-utils/update-project.ts";
import { planUpdate } from "./update.ts";

const require = createRequire(import.meta.url);

/** Each file is formatted in a process. */
const FORMAT_TIMEOUT = 60_000;

const tabs = {
  ".prettierrc": { useTabs: true, singleQuote: true },
  ".oxfmtrc.json": { useTabs: true, singleQuote: true },
  "biome.json": {
    css: { parser: { tailwindDirectives: true } },
    javascript: { formatter: { quoteStyle: "single" } },
  },
};

/** What a person runs to check the format of files. */
const checks: Record<string, string[]> = {
  prettier: ["prettier", "bin/prettier.cjs", "--check"],
  oxfmt: ["oxfmt", "bin/oxfmt", "--check"],
  "@biomejs/biome": ["@biomejs/biome", "bin/biome", "format"],
};

function getValue<T>(result: Result<T>) {
  if (!result.ok) throw new Error(result.message);
  return result.value;
}

/** Creates a project that names these formatters. */
function createProjectWith(...names: string[]) {
  const project = createProject("vite");
  const packageJson = JSON.parse(project.read("package.json"));
  for (const name of names) {
    packageJson.devDependencies[name] = "*";
  }
  project.write("package.json", JSON.stringify(packageJson));
  for (const [path, value] of Object.entries(tabs)) {
    project.write(path, JSON.stringify(value));
  }
  return project;
}

function add(
  { path: project }: TestFolder,
  names: PlanAddOptions["names"] = ["dialog"],
) {
  const options = { client: "cli", names, project } as const;
  return changeProject({ project, plan: () => planAdd(options) });
}

/** The files that a person did not have before. */
function getNewFiles(before: Record<string, string>, project: TestFolder) {
  return Object.keys(readAll(project)).filter((path) => !(path in before));
}

function getFormatNotes(result: Result<{ notes: { code: string }[] }>) {
  return getValue(result).notes.filter(({ code }) => code === "FORMAT");
}

test.each([
  { packageName: "prettier", title: "Prettier" },
  { packageName: "oxfmt", title: "Oxfmt" },
  { packageName: "@biomejs/biome", title: "Biome" },
])(
  "our new files pass the check of $title, and an update has no conflict",
  async ({ packageName, title }) => {
    await using context = await startSignedInServer();
    context.server.latest = "2026-12-01";
    using project = createProjectWith(packageName);
    linkFormatter(project.path, packageName);
    const before = readAll(project);
    const check = () => {
      const [name = "", bin = "", ...args] = checks[packageName] ?? [];
      const program = join(
        dirname(require.resolve(`${name}/package.json`)),
        bin,
      );
      const files = getNewFiles(before, project);
      expect(files).toContain("ariakit.json");
      expect(files).toContain("src/components/ui/index.css");
      // It throws when a file has another format.
      execFileSync(process.execPath, [program, ...args, ...files], {
        cwd: project.path,
        stdio: "pipe",
      });
    };

    const message = `Formatted with ${title}.`;
    const result = await add(project);
    expect(getFormatNotes(result)).toEqual([{ code: "FORMAT", message }]);
    expect(project.read("src/components/ui/button.tsx")).toContain("\n\t");
    check();
    // The other files of the person have no other format now.
    const { "src/index.css": css, ...files } = before;
    expect(readAll(project)).toMatchObject(files);
    expect(project.read("src/index.css")).toContain(css?.trim().split("\n")[0]);

    // The next one finds our formatted files, and they are not different.
    const next = getValue(await add(project, ["ui/separator"]));
    expect(next.kept).toEqual([]);
    check();
    const again = getValue(await add(project, ["dialog", "ui/separator"]));
    expect(again).toMatchObject({ write: [], kept: [], notes: [] });

    const path = "src/components/ui/separator.tsx";
    project.write(path, `// mine\n${project.read(path)}`);
    context.server.latest = "2026-12-15";
    const update = await changeProject({
      project: project.path,
      plan: () => planUpdate({ client: "cli", project: project.path }),
    });
    expect(getValue(update)).toMatchObject({ conflicts: [], kept: [path] });
    check();
  },
  FORMAT_TIMEOUT,
);

test("with two formatters, our files stay as they are", async () => {
  await using _context = await startSignedInServer();
  using plain = createProjectWith();
  using project = createProjectWith("prettier", "@biomejs/biome");
  linkFormatter(project.path, "prettier");
  linkFormatter(project.path, "@biomejs/biome");
  const before = readAll(project);
  const message =
    "This project has Prettier and Biome, so our files have our own format. Format them with the one that you use.";
  const result = await add(project);
  expect(getFormatNotes(result)).toEqual([{ code: "FORMAT", message }]);
  expect(getFormatNotes(await add(plain))).toEqual([]);
  for (const path of getNewFiles(before, project)) {
    expect(project.read(path)).toBe(plain.read(path));
  }
});

test("a formatter that is not installed does not stop add", async () => {
  await using _context = await startSignedInServer();
  using project = createProjectWith("prettier");
  const message =
    "Prettier is not in node_modules, so our files have our own format.";
  const result = await add(project);
  expect(getFormatNotes(result)).toEqual([{ code: "FORMAT", message }]);
});

test("our files are no edit when they change what the formatter does", async () => {
  // As the Tailwind plugin of Prettier, which knows only the classes that the
  // stylesheets have.
  await using _context = await startSignedInServer();
  using project = createProjectWith();
  addFakePrettier(
    project,
    `(text, { filepath }) => {
      if (!filepath.endsWith(".tsx")) return text;
      const { existsSync } = require("node:fs");
      const hasStyles = existsSync("src/components/ui/index.css");
      return text.trimEnd() + (hasStyles ? "\\n" : "\\n\\n");
    }`,
  );
  await add(project, ["ui/dialog"]);
  const path = "src/components/ui/button.tsx";
  expect(project.read(path)).toMatch(/\n\n$/);
  expect(getValue(await add(project, ["ui/dialog"])).kept).toEqual([]);
  project.write(path, `${project.read(path)}export const mine = 1;\n`);
  const { kept } = getValue(await add(project, ["ui/dialog"]));
  expect(kept).toEqual([path]);
});

test("says nothing about an edit in a project without a formatter", async () => {
  await using _context = await startSignedInServer();
  using project = createProjectWith();
  await add(project, ["ui/button"]);
  const path = "src/components/ui/button.tsx";
  project.write(path, `${project.read(path)}export const mine = 1;\n`);
  const { kept, notes } = getValue(await add(project, ["ui/button"]));
  expect({ kept, notes }).toEqual({ kept: [path], notes: [] });
});

test("writes an ariakit.json that it can read", async () => {
  await using _context = await startSignedInServer();
  using project = createProjectWith();
  addFakePrettier(
    project,
    `(text, { filepath }) =>
      filepath.endsWith(".json") ? text.replace(/\\n}/, ",\\n}") : text`,
  );
  const { notes } = getValue(await add(project, ["ui/button"]));
  const message =
    "Formatted with Prettier. Prettier could not format ariakit.json, so this file has our own format.";
  expect(notes).toEqual([{ code: "FORMAT", message }]);
  JSON.parse(project.read("ariakit.json"));
  getValue(await add(project, ["ui/separator"]));
});

test("says when a difference can be only the format", async () => {
  await using _context = await startSignedInServer();
  using project = createProjectWith();
  addFakePrettier(
    project,
    `(text, { filepath }) =>
      filepath.endsWith(".json") ? text : text.replaceAll('"', "'")`,
  );
  await add(project, ["ui/separator"]);
  const paths = Object.keys(readAll(project)).filter((path) =>
    /^src\/components\/ui\/(?!index)/.test(path),
  );
  // A fresh clone has no packages, and a plugin can be missing too.
  const removePackages = () =>
    rmSync(join(project.path, "node_modules"), { recursive: true });
  const breakPrettier = () =>
    addFakePrettier(project, `() => { throw new Error("No plugin"); }`);
  for (const change of [breakPrettier, removePackages]) {
    change();
    const { kept, notes } = getValue(await add(project, ["ui/separator"]));
    const message = `Prettier did not run on ${kept.length} files, such as ${kept[0]}, so a difference there can be only the format.`;
    expect(notes).toEqual([{ code: "FORMAT", message }]);
    expect(paths).toEqual(expect.arrayContaining(kept));
  }
});

test("files from before the project had a formatter stay as they are", async () => {
  await using _context = await startSignedInServer();
  using project = createProjectWith();
  const css = project.read("src/index.css");
  await add(project);
  addFakePrettier(project, `(text) => text.replaceAll('"', "'")`);
  const before = readAll(project);
  const again = getValue(await add(project));
  expect(again).toMatchObject({ write: [], kept: [], notes: [] });
  expect(readAll(project)).toEqual(before);

  // The import in the stylesheet of the person gets no format.
  project.write("src/index.css", css);
  const { write, notes } = getValue(await add(project));
  expect(write.map(({ path }) => path)).toEqual(["src/index.css"]);
  expect(notes).toEqual([]);
  expect(readAll(project)).toEqual(before);
});

test("stops when the signal aborts", async () => {
  using project = createProjectWith();
  addFakePrettier(project, `(text) => text`);
  const signal = AbortSignal.abort(new Error("Stopped"));
  const fileFormat = createFileFormat(project.path, { signal });
  const files = [{ path: "a.ts", text: "a" }];
  await expect(fileFormat.format(files)).rejects.toThrow("Stopped");
  const file = { path: "a.ts", text: "a", before: "b" };
  await expect(fileFormat.isFormatted(file)).rejects.toThrow("Stopped");
});

test("a file that the formatter cannot read gets our text", async () => {
  await using _context = await startSignedInServer();
  using plain = createProjectWith();
  await add(plain);
  using project = createProjectWith();
  addFakePrettier(
    project,
    `(text, { filepath }) => {
      if (filepath.endsWith(".json")) return text;
      if (filepath.endsWith("button.tsx")) throw new Error("No");
      return text.replace(/^(?!\\/\\/ formatted)/, "// formatted\\n");
    }`,
  );
  const path = "src/components/ui/button.tsx";
  const message = `Formatted with Prettier. Prettier could not format ${path}, so this file has our own format.`;
  const result = await add(project);
  expect(getFormatNotes(result)).toEqual([{ code: "FORMAT", message }]);
  expect(project.read(path)).toBe(plain.read(path));
  const otherPath = "src/components/ui/dialog.tsx";
  expect(project.read(otherPath)).toBe(
    `// formatted\n${plain.read(otherPath)}`,
  );
});

test("all files keep our text when the time is over", async () => {
  using project = createProjectWith();
  addFakePrettier(
    project,
    `(text) => {
      if (text === "b") for (;;);
      return "formatted";
    }`,
  );
  const fileFormat = createFileFormat(project.path, { timeout: 2_000 });
  const files = ["a", "b", "c"].map((text) => ({ path: `${text}.ts`, text }));
  expect(await fileFormat.format(files)).toEqual(
    new Map(files.map(({ path, text }) => [path, text])),
  );
  expect(fileFormat.getMessage(["a.ts", "b.ts"])).toBe(
    "Prettier could not format 2 files, such as a.ts, so they have our own format.",
  );
  // Nothing was written, so there is nothing to say.
  expect(fileFormat.getMessage([])).toBeUndefined();
});

test("a file is no format of ours when the time is over", async () => {
  using project = createProjectWith();
  addFakePrettier(project, `(text) => { for (;;); }`);
  const fileFormat = createFileFormat(project.path, { timeout: 1_000 });
  const file = { path: "a.ts", text: "a", before: "b" };
  expect(await fileFormat.isFormatted(file)).toBe(false);
  expect(await fileFormat.isFormatted({ ...file, before: null })).toBe(false);
  expect(fileFormat.getMessage([])).toBe(
    "Prettier did not run on a.ts, so a difference there can be only the format.",
  );
});

test("index.css gets a format only when it had the same one before", async () => {
  using project = createProjectWith();
  addFakePrettier(project, `(text) => text.replaceAll('"', "'")`);
  const fileFormat = createFileFormat(project.path);
  const path = "index.css";
  const text = `@import "a";\n@import "b";\n`;
  const formatted = text.replaceAll('"', "'");
  const getText = async (before: string | null) =>
    (await fileFormat.format([{ path, text, before }])).get(path);
  expect(await getText(null)).toBe(formatted);
  expect(await getText(`@import 'a';\n`)).toBe(formatted);
  expect(await getText(`@import "a";\n`)).toBe(text);
});

test("formats a text again when the first run is not enough", async () => {
  await using context = await startSignedInServer();
  context.server.latest = "2026-12-01";
  using project = createProjectWith();
  // As Prettier does for some stylesheets.
  addFakePrettier(
    project,
    `(text) => {
      if (text.startsWith("/* 2 */") || text.startsWith("{")) return text;
      return text.startsWith("/* 1 */")
        ? text.replace("1", "2")
        : "/* 1 */" + text;
    }`,
  );
  await add(project, ["ui/separator"]);
  const paths = Object.keys(readAll(project)).filter((path) =>
    /^src\/components\/ui\/(?!index)/.test(path),
  );
  expect(paths.length).toBeGreaterThan(1);
  const update = async () => {
    const options = { client: "cli", project: project.path } as const;
    return getValue(await planUpdate(options));
  };
  context.server.latest = "2026-12-15";
  for (const run of ["2", "1"]) {
    for (const path of paths) {
      const text = project.read(path).replace(/^\/\* \d \*\//, `/* ${run} */`);
      project.write(path, text);
    }
    // Nobody edited a file, also when a person ran the formatter only once.
    expect(await update()).toMatchObject({ kept: [], conflicts: [] });
    expect(getValue(await add(project, ["ui/separator"])).kept).toEqual([]);
  }
});

test.each([
  {
    formatters: ["@biomejs/biome"],
    bin: ["@biomejs/biome", "bin/biome"],
    args: ["check", "--write"],
  },
  {
    formatters: ["prettier", "@biomejs/biome"],
    bin: ["prettier", "bin/prettier.cjs"],
    args: ["--write"],
  },
])(
  "add knows our files after a person runs $bin.0 $args.0",
  async ({ formatters, bin: [name = "", bin = ""], args }) => {
    await using _context = await startSignedInServer();
    using project = createProjectWith(...formatters);
    for (const formatter of formatters) {
      linkFormatter(project.path, formatter);
    }
    await add(project, ["ui/dialog"]);
    const program = join(dirname(require.resolve(`${name}/package.json`)), bin);
    const before = readAll(project);
    execFileSync(process.execPath, [program, ...args, "src/components"], {
      cwd: project.path,
      stdio: "pipe",
    });
    expect(readAll(project)).not.toEqual(before);
    const path = "src/components/ui/button.tsx";
    project.write(path, `${project.read(path)}// mine\n`);
    const { kept, notes } = getValue(await add(project, ["ui/dialog"]));
    expect({ kept, notes }).toEqual({ kept: [path], notes: [] });
  },
  FORMAT_TIMEOUT,
);
