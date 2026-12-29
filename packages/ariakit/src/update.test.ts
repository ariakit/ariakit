import { existsSync, renameSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { formatConfig } from "./config.ts";
import type { Plan, Result, UpdateOptions } from "./protocol.ts";
import { TEST_NOTICE } from "./test-utils/fixtures.ts";
import { createFolder } from "./test-utils/project.ts";
import { startSignedInServer } from "./test-utils/sign-in.ts";
import {
  addFakePrettier,
  createUpdateProject,
} from "./test-utils/update-project.ts";
import type { UpdateProject } from "./test-utils/update-project.ts";
import { planUpdate } from "./update.ts";

const oldVersion = "2026-12-01";
const newVersion = "2026-12-15";

// In the new version, the title of the card is a component of its own.
const components = ["button", "card", "separator"];
const newComponents = ["button", "card", "card-title", "separator"];

/** In milliseconds. The processes are slow on a busy machine. */
const FORMAT_TIMEOUT = 60_000;

type Context = Awaited<ReturnType<typeof startSignedInServer>>;

function getFileRequests(context: Context) {
  return context.getRequests().filter((path) => path.includes("/files?"));
}

function plan({ path }: UpdateProject, options: Partial<UpdateOptions> = {}) {
  return planUpdate({ client: "cli", project: path, ...options });
}

function getValue(result: Result<Plan>) {
  if (result.ok) return result.value;
  throw new Error(`${result.code}: ${result.message}`);
}

/** The note about our own files. */
function getMovedNote({ getPath }: UpdateProject) {
  const path = getPath("components/card.tsx");
  const message = `CardTitleProps and CardTitle from ${path} are in ${getPath("components/card-title.tsx")} now.`;
  return { code: "MOVED", path, message };
}

const old = { version: oldVersion, components } as const;
const next = { version: newVersion, components: newComponents } as const;

test.each([
  { name: "" },
  { name: "prettier" },
  { name: "oxfmt" },
  { name: "biome format" },
  { name: "biome check" },
])(
  "without an edit, an update is the same as a new add ($name)",
  async ({ name }) => {
    await using _context = await startSignedInServer();
    const [first = ""] = name.split(" ");
    const packageName = first === "biome" ? "@biomejs/biome" : first;
    const installed = packageName ? [packageName] : [];
    using project = await createUpdateProject({ ...old, installed });
    using other = await createUpdateProject({ ...next, installed });
    for (const { write, format } of [project, other]) {
      write(".prettierrc", `{ "semi": false, "tabWidth": 4 }`);
      write(".oxfmtrc.json", `{ "semi": false, "tabWidth": 4 }`);
      if (name) await format(name);
    }
    const value = getValue(await plan(project));
    expect(value.kept).toEqual([]);
    project.apply(value);
    expect(project.readAll()).toEqual({
      ...other.readAll(),
      // The formatter of the project wrote it.
      "ariakit.json": expect.any(String),
    });
    expect(project.readConfig()).toEqual(other.readConfig());
    // The second time, there is nothing to do.
    expect(getValue(await plan(project))).toMatchObject({
      from: newVersion,
      to: newVersion,
      write: [],
      remove: [],
      kept: [],
    });
  },
  FORMAT_TIMEOUT,
);

test.each([{ edit: "" }, { edit: "// mine\n" }])(
  "new code has the format of the project ($edit)",
  async ({ edit }) => {
    await using _context = await startSignedInServer();
    using project = await createUpdateProject(old);
    // It changes only a line of the new version, so the file says nothing about
    // it before the update.
    addFakePrettier(
      project,
      `(text) => text.replace("bg-danger text-white", "text-white bg-danger")`,
    );
    const path = project.getPath("components/button.tsx");
    project.write(path, `${edit}${project.read(path)}`);
    project.apply(getValue(await plan(project)));
    const text = project.read(path);
    expect(text.startsWith(edit)).toBe(true);
    expect(text).toContain('danger: "text-white bg-danger"');
  },
);

test("an update keeps CRLF, another folder, and the lines of Next.js", async () => {
  await using _context = await startSignedInServer();
  const params = {
    name: "next",
    folders: {
      examples: "components/examples",
      components: "components/ui",
      styles: "styles",
    },
  } as const;
  using project = await createUpdateProject({ ...params, ...old });
  using other = await createUpdateProject({ ...params, ...next });
  expect(project.read("components/ui/button.tsx")).toContain(`"use client";`);
  for (const { change, read, write } of [project, other]) {
    await change((text) => text.replaceAll("\n", "\r\n"));
    for (const path of ["ariakit.json", "app/globals.css"]) {
      write(path, read(path).replaceAll("\n", "\r\n"));
    }
  }
  const page = "app/page.tsx";
  project.write(page, `import { CardTitle } from "@/components/ui/card";`);
  project.apply(getValue(await plan(project)));
  const files = project.readAll();
  expect(files[page]).toBe(
    `import { CardTitle } from "@/components/ui/card-title";`,
  );
  // The new files have our line breaks.
  const newPaths = [page, "components/ui/card-title.tsx"];
  const getOthers = (files: Record<string, string>) =>
    Object.entries(files).filter(([path]) => !newPaths.includes(path));
  expect(getOthers(files)).toEqual(getOthers(other.readAll()));
});

test("an update keeps an edit in each file", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  using other = await createUpdateProject(next);
  const change = (text: string, path: string) =>
    path.includes("card-title") ? text : `/* mine */\n${text}`;
  await project.change(change);
  await other.change(change);
  const value = getValue(await plan(project));
  expect(value.conflicts).toEqual([]);
  project.apply(value);
  expect(project.readAll()).toEqual(other.readAll());
});

test("an update follows the settings of the project", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(next);
  // The person can write this file in another format.
  project.write("ariakit.json", JSON.stringify(project.readConfig()));
  expect(getValue(await plan(project)).write).toEqual([]);

  const packageJson = JSON.parse(project.read("package.json"));
  packageJson.dependencies.next = "^16.0.0";
  project.write("package.json", JSON.stringify(packageJson));
  const path = project.getPath("components/card.tsx");
  expect(project.read(path)).toContain('from "./frame.tsx"');
  project.write("tsconfig.json", "{}");
  project.write("tsconfig.app.json", "{}");
  project.apply(getValue(await plan(project)));
  // Only the person or an agent changes `useClient`.
  const settings = { endings: "remove", useClient: false };
  expect(project.readConfig()).toMatchObject(settings);
  expect(project.read(path)).toContain('from "./frame"');
  expect(project.read(path)).not.toContain("use client");
  expect(getValue(await plan(project)).write).toEqual([]);
});

test("has no plan that nobody can write", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  using folder = createFolder();
  const source = join(project.path, "src/components");
  const target = join(folder.path, "components");
  renameSync(source, target);
  symlinkSync(target, source, "junction");
  expect(await plan(project)).toMatchObject({
    code: "CONFIG",
    message: expect.stringContaining("leads out of the project"),
  });
});

test("refuses a side that fits no conflict", async () => {
  await using context = await startSignedInServer({ plus: true });
  context.server.notice = TEST_NOTICE;
  using project = await createUpdateProject({
    version: oldVersion,
    components: ["button"],
  });
  const path = project.getPath("components/button.tsx");
  const text = project.read(path);
  project.write(path, text.replace('"touch-manipulation"', '"touch-none"'));
  expect(await plan(project)).toMatchObject({
    code: "CONFLICT",
    data: { conflicts: [{ path }] },
  });
  const options = [
    { mine: ["dialog.tsx"] },
    { new: ["src/button.tsx"] },
    { mine: [path], new: ["button.tsx"] },
  ];
  for (const option of options) {
    expect(await plan(project, option)).toMatchObject({
      ok: false,
      code: "REQUEST",
      notice: TEST_NOTICE,
    });
  }
  for (const option of [{ mine: ["button.tsx"] }, { new: [`./${path}`] }]) {
    expect(await plan(project, option)).toMatchObject({ ok: true });
  }
});

test("the code of the person stays when an import is not ours", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  const packageJson = JSON.parse(project.read("package.json"));
  packageJson.imports = { "#design/card": "./src/controls.ts" };
  project.write("package.json", JSON.stringify(packageJson));
  const files = {
    "src/controls.ts": `export const CardTitle = "div";\n`,
    "src/App.tsx": `import { CardTitle } from "#design/card";\n`,
    "src/guide.ts": `export const before = \`
import { CardTitle } from "./components/ui/card";
\`;
`,
    "src/other.tsx": `import { CardTitle } from "#kit/card";\n`,
  };
  for (const [path, text] of Object.entries(files)) {
    project.write(path, text);
  }
  const value = getValue(await plan(project));
  project.apply(value);
  expect(project.readAll()).toMatchObject(files);
  const newFile = project.getPath("components/card-title.tsx");
  const place = `CardTitle from ${project.getPath("components/card.tsx")} is in ${newFile} now.`;
  expect(value.notes).toEqual([
    getMovedNote(project),
    {
      code: "MOVED",
      path: "src/guide.ts",
      message: `${place} Check "./components/ui/card" in src/guide.ts by hand.`,
    },
    {
      code: "MOVED",
      path: "src/other.tsx",
      message: `${place} Check "#kit/card" in src/other.tsx by hand.`,
    },
  ]);
});

test("changes the imports of a name that is in another file now", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  const files = {
    "src/App.tsx": `import { Card, CardTitle } from "./components/ui/card";\n`,
    "src/pages/home.tsx": `import * as ui from "../components/ui/card";
export const Title = ui.CardTitle;
`,
    "src/other.tsx": `import { CardTitle } from "./card";\n`,
  };
  for (const [path, text] of Object.entries(files)) {
    project.write(path, text);
  }
  const value = getValue(await plan(project));
  const { notes, write } = value;
  project.apply(value);
  const newFile = project.getPath("components/card-title.tsx");
  const place = `CardTitle from ${project.getPath("components/card.tsx")} is in ${newFile} now.`;
  expect(notes).toEqual([
    getMovedNote(project),
    {
      code: "MOVED",
      path: "src/App.tsx",
      message: `${place} The import in src/App.tsx is different.`,
    },
    {
      code: "MOVED",
      path: "src/pages/home.tsx",
      message: `${place} Check "../components/ui/card" in src/pages/home.tsx by hand.`,
    },
  ]);
  expect(project.read("src/App.tsx"))
    .toBe(`import { Card } from "./components/ui/card";
import { CardTitle } from "./components/ui/card-title";
`);
  expect(write.map(({ path }) => path)).not.toContain("src/other.tsx");
  expect(project.readConfig().components).toContain("card-title");
  expect(project.read(newFile)).toContain("function CardTitle");
});

test("an agent changes the imports itself", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using project = await createUpdateProject({
    version: oldVersion,
    components: ["badge", "card"],
  });
  const app = `import { Badge } from "./components/ui/badge";
import { CardTitle } from "./components/ui/card";
`;
  project.write("src/App.tsx", app);
  const value = getValue(await plan(project, { client: "mcp" }));
  const title = project.getPath("components/card-title.tsx");
  const badge = project.getPath("components/badge.tsx");
  const { notes, latest } = value;
  expect(latest).toBe(newVersion);
  expect(notes.map(({ message }) => message)).toEqual([
    "The new version has no ui/badge.",
    getMovedNote(project).message,
    ...["BadgeProps", "Badge"].map(
      (name) =>
        `${name} from ${badge} is gone. Use a span with your own classes.`,
    ),
  ]);
  project.apply(value);
  const files = project.readAll();
  expect(files["src/App.tsx"]).toBe(app);
  expect(files).toHaveProperty([title]);
  expect(files).not.toHaveProperty([badge]);
  const again = getValue(await plan(project, { client: "mcp" }));
  expect(again).toMatchObject({ write: [], remove: [], notes: [] });
});

test("stops when another file is where a new one must go", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  const path = project.getPath("components/card-title.tsx");
  project.write(path, "export const mine = 1;\n");
  // An import could mean this one too.
  const hidden = path.replace(".tsx", ".js");
  project.write(hidden, "export const mine = 1;\n");
  expect(await plan(project)).toMatchObject({
    ok: false,
    code: "EXISTS",
    data: { paths: [path] },
  });
  project.remove(path);
  expect(await plan(project)).toMatchObject({
    ok: false,
    code: "EXISTS",
    message: `This file is in the way of a new file of ours: ${hidden}.`,
  });
  project.remove(hidden);
  using other = await createUpdateProject(next);
  project.write(path, other.read(path));
  const value = getValue(await plan(project));
  expect(value.write.map((file) => file.path)).not.toContain(path);
});

test("the older version and all components solve a Git conflict of ariakit.json", async () => {
  await using _context = await startSignedInServer();
  const base = { components: ["button"] };
  using start = await createUpdateProject({ ...base, version: oldVersion });
  // One branch only updates. The other one only adds two components.
  using project = await createUpdateProject({ ...base, version: newVersion });
  using added = await createUpdateProject(old);
  const startFiles = start.readAll();
  // Without a conflict, Git takes each file from the branch that changed it.
  for (const [path, text] of Object.entries(added.readAll())) {
    if (startFiles[path] === text) continue;
    project.write(path, text);
  }
  project.write("ariakit.json", formatConfig(added.readConfig()));

  project.apply(getValue(await plan(project)));
  using other = await createUpdateProject(next);
  expect(project.readAll()).toEqual(other.readAll());
});

test("an update keeps the import paths, also in a new file", async () => {
  await using _context = await startSignedInServer();
  const params = {
    name: "next",
    folders: {
      examples: "components",
      components: "components/ui",
      styles: "components/ui",
    },
    imports: { components: "@/components/ui" },
  } as const;
  using project = await createUpdateProject({ ...params, ...old });
  using other = await createUpdateProject({ ...params, ...next });
  const value = getValue(await plan(project));
  expect(value).toMatchObject({ kept: [], conflicts: [] });
  project.apply(value);
  expect(project.readAll()).toEqual(other.readAll());
  expect(project.readConfig().imports).toEqual(params.imports);
  const code = Object.entries(project.readAll())
    .filter(([path]) => /^components\/.*\.tsx?$/.test(path))
    .map(([, text]) => text)
    .join("\n");
  expect(code).toContain('from "@/components/ui/frame";');
  expect(code).not.toMatch(/from "\./);
});

test.each([
  { folder: "src/components/ui", start: "@/components/ui" },
  { folder: "src/components", start: "@acme/ui/components" },
  { folder: "src/ui", start: "#kit" },
  // The end of the import path is not the end of the folder.
  { folder: "src/components/ui", start: "@acme/kit/components" },
])(
  "a name that moves keeps the import path $start in the code of the person",
  async ({ folder, start }) => {
    await using _context = await startSignedInServer();
    using project = await createUpdateProject({
      ...old,
      folders: { examples: "src/examples", components: folder, styles: folder },
      imports: { components: start },
    });
    const page = "src/page.tsx";
    project.write(page, `import { CardTitle } from "${start}/card";\n`);
    project.apply(getValue(await plan(project)));
    expect(project.read(page)).toBe(
      `import { CardTitle } from "${start}/card-title";\n`,
    );
  },
);

test.each(['"use client";\n\n', '"use client";\n', "'use client'\n\n"])(
  "a person can correct useClient in ariakit.json, with %j in the files",
  async (line) => {
    await using _context = await startSignedInServer();
    using project = await createUpdateProject(old);
    const config = project.readConfig();
    expect(config.useClient).toBe(false);
    project.write("ariakit.json", formatConfig({ ...config, useClient: true }));
    const needsLine = (path: string) => /\.tsx?$/.test(path);
    await project.change((text, path) =>
      needsLine(path) ? line + text : text,
    );
    const value = getValue(await plan(project));
    expect(value.conflicts).toEqual([]);
    project.apply(value);
    expect(project.readConfig().useClient).toBe(true);
    for (const [path, text] of Object.entries(project.readAll())) {
      if (!path.startsWith("src/components/ui/")) continue;
      const count = text.split("use client").length - 1;
      expect({ path, count }).toEqual({ path, count: needsLine(path) ? 1 : 0 });
    }
    expect(getValue(await plan(project)).write).toEqual([]);
  },
);

test("a person can remove the line of useClient from the files", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject({ ...old, name: "next" });
  const config = project.readConfig();
  expect(config.useClient).toBe(true);
  project.write("ariakit.json", formatConfig({ ...config, useClient: false }));
  await project.change((text) => text.replace('"use client";\n\n', ""));
  const value = getValue(await plan(project));
  expect(value).toMatchObject({ conflicts: [], kept: [] });
  project.apply(value);
  for (const text of Object.values(project.readAll())) {
    expect(text).not.toContain("use client");
  }
});

test("says when only the format differs", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  // Without its semicolon, a line of a stylesheet has another meaning.
  await project.change((text, path) =>
    path.endsWith(".css") ? text : text.replaceAll(";\n", "\n"),
  );
  const { notes, conflicts, kept } = getValue(await plan(project));
  expect({ conflicts, kept }).toEqual({ conflicts: [], kept: [] });
  const paths = notes.flatMap(({ code, path }) =>
    code === "FORMAT" ? path : [],
  );
  expect(paths).toContain(project.getPath("components/button.tsx"));
});

test("raises old packages, and stops for old Tailwind CSS", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using project = await createUpdateProject(old);
  const packageJson = JSON.parse(project.read("package.json"));
  Object.assign(packageJson.dependencies, {
    "@ariakit/react": "0.4.44",
    clava: "^0.7.5",
  });
  project.write("package.json", JSON.stringify(packageJson));
  expect(getValue(await plan(project))).toMatchObject({
    packages: {
      missing: { "@ariakit/tailwind": "^0.3.0" },
      tooOld: { "@ariakit/react": "^0.4.45" },
    },
    install: {
      manager: "npm",
      commands: [
        `npm install "@ariakit/react@^0.4.45" "@ariakit/tailwind@^0.3.0"`,
      ],
    },
  });

  packageJson.devDependencies.tailwindcss = "~4.2.0";
  project.write("package.json", JSON.stringify(packageJson));
  expect(await plan(project)).toMatchObject({
    ok: false,
    code: "PACKAGES",
    message:
      "This project has a package that is too old. Our files need tailwindcss >=4.3.3.",
    data: { packages: { tooOld: { tailwindcss: ">=4.3.3" } } },
  });
  // An agent knows which packages the project has.
  expect(getValue(await plan(project, { client: "mcp" }))).toMatchObject({
    needs: { tailwindcss: ">=4.3.3", "@ariakit/react": "^0.4.45" },
    packages: { missing: {}, tooOld: {} },
    install: null,
  });
});

test("another package can bring React and Tailwind CSS", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  // As in an app of a monorepo. The MCP server adds files there too.
  project.write(
    "src/index.css",
    project
      .read("src/index.css")
      .replace(/@import "tailwindcss".*/, '@import "@acme/ui/globals.css";'),
  );
  const dependencies = { clava: "^0.7.5" };
  // This app is at the root, and its own packages have the rest.
  const workspaces = ["packages/*"];
  project.write("package.json", JSON.stringify({ workspaces, dependencies }));
  const value = getValue(await plan(project));
  expect(value).toMatchObject({
    to: newVersion,
    needs: { react: ">=19", tailwindcss: ">=4.3.3" },
  });
  expect(value.write.length).toBeGreaterThan(1);
  // The person did not install these two here, so we do not either.
  const missing = Object.keys(value.packages.missing);
  expect(missing).toEqual(["@ariakit/react", "@ariakit/tailwind"]);
  expect(value.packages.tooOld).toEqual({});
  const commands = value.install?.commands.join();
  expect(commands).toContain("@ariakit/react@");
  expect(commands).not.toMatch(/ "(?:react|tailwindcss)@/);
});

test("a stopped update is no error", async () => {
  await using context = await startSignedInServer();
  using project = await createUpdateProject(old);
  context.server.heldPath = "/api/cli/v1/files";
  const controller = new AbortController();
  const result = plan(project, { signal: controller.signal });
  await expect.poll(() => getFileRequests(context)).toHaveLength(1);
  const reason = new Error("The person pressed Ctrl+C");
  controller.abort(reason);
  await expect(result).rejects.toBe(reason);
});

test("an update stops while a formatter runs", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  // A formatter that does not end before the test stops it.
  addFakePrettier(
    project,
    `() => { require("node:fs").writeFileSync("started", ""); for (;;); }`,
  );
  const path = project.getPath("components/button.tsx");
  project.write(path, `// mine\n${project.read(path)}`);

  const controller = new AbortController();
  const result = plan(project, { signal: controller.signal });
  await expect
    .poll(() => existsSync(join(project.path, "started")), { timeout: 10_000 })
    .toBe(true);
  const reason = new Error("The person pressed Ctrl+C");
  controller.abort(reason);
  await expect(result).rejects.toBe(reason);
}, 20_000);

test("a wrong package is a mistake of the server", async () => {
  await using _context = await startSignedInServer();
  using project = await createUpdateProject(old);
  // The range is read only for a package that the project has.
  const packageJson = JSON.parse(project.read("package.json"));
  packageJson.dependencies.clava = "^0.7.0";
  project.write("package.json", JSON.stringify(packageJson));
  const { fetch } = globalThis;
  using _spy = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, init) => {
      const response = await fetch(url, init);
      if (!response.url.includes("/files?")) return response;
      const answer = await response.json();
      answer.manifest.packages.clava = "wrong";
      return Response.json(answer, response);
    });
  expect(await plan(project)).toEqual({
    ok: false,
    code: "SERVER",
    message: "The server sent a wrong package: clava@wrong.",
  });
});

test("returns the errors of the project and of the server", async () => {
  await using context = await startSignedInServer({ plus: true });
  context.server.notice = TEST_NOTICE;
  using project = await createUpdateProject(next);
  // An old plan never moves a project back.
  expect(await plan(project, { version: oldVersion })).toMatchObject({
    ok: false,
    code: "REQUEST",
  });
  expect(
    await planUpdate({ client: "mcp", project: project.path }),
  ).toMatchObject({ ok: true, notice: TEST_NOTICE });

  using other = await createUpdateProject(old);
  // The answers come, and the model of the old version does not.
  Object.defineProperty(context.server, "error", {
    get: () =>
      context.getRequests().at(-1)?.includes("/model?") ? "LIMIT" : null,
  });
  expect(await plan(other)).toMatchObject({
    ok: false,
    code: "LIMIT",
    notice: TEST_NOTICE,
  });
  Object.defineProperty(context.server, "error", { value: null });

  const packageJson = project.read("package.json");
  const oldPackageJson = packageJson.replace(/"react": ".+?"/, '"react": "18"');
  project.write("package.json", oldPackageJson);
  expect(await plan(project)).toMatchObject({ ok: false, code: "REQUIREMENT" });
  project.write("package.json", packageJson);

  project.remove("ariakit.json");
  expect(await plan(project)).toMatchObject({ ok: false, code: "CONFIG" });
});

test.skipIf(process.platform === "win32")(
  "names a file that it cannot read",
  async () => {
    await using _context = await startSignedInServer();
    using project = await createUpdateProject(old);
    // A link to itself.
    const link = join(project.path, "src/link.ts");
    symlinkSync(link, link);
    expect(await plan(project)).toEqual({
      ok: false,
      code: "WRITE",
      message: `Cannot read or write ${link} (ELOOP).`,
    });
  },
);
