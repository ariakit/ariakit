import { rmSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { chooseConfig } from "./choose-config.ts";
import { formatConfig } from "./config.ts";
import { placeFiles } from "./place-files.ts";
import { planAdd } from "./plan-add.ts";
import { readProject } from "./project.ts";
import type { Name, ProjectConfig } from "./protocol.ts";
import { getDocs, getFiles } from "./requests.ts";
import { placeSource } from "./source.ts";
import { createProject } from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";
import { startSignInServer } from "./test-utils/sign-in.ts";

function getProject({ path }: TestFolder) {
  const project = readProject(path);
  if (!project.ok) throw new Error(project.message);
  return project.value;
}

async function startSignedIn() {
  const context = await startSignInServer();
  context.writeLogin({ token: context.server.addLogin() });
  return context;
}

async function read(name: Name, folder?: TestFolder) {
  const answer = await getDocs({ client: "cli", name });
  if (!answer.ok) throw new Error(answer.message);
  const project = folder && getProject(folder);
  const files = placeSource(answer.value, project) ?? {};
  return Object.entries(files)
    .map(([path, text]) => `// ${path}\n\n${text}`)
    .join("\n");
}

test.each([
  "astro",
  "next",
  "next-src",
  "react-router",
  "tanstack-start",
  "vite",
] as const)(
  "shows the files that add writes in a new %s project",
  async (name) => {
    await using _context = await startSignedIn();
    using folder = createProject(name);
    const examples = ["dialog", "code-block"];
    const answer = await getFiles({ client: "cli", names: examples });
    if (!answer.ok) throw new Error(answer.message);
    const { manifest, files } = answer.value;
    const chosen = chooseConfig({ project: getProject(folder), manifest });
    if (!chosen.ok) throw new Error(chosen.message);
    const { folders, endings, useClient } = chosen.value.config;
    const added = placeFiles({
      manifest,
      files,
      folders,
      endings,
      useClient,
      packages: [],
      examples,
    });
    const getAdded = (...paths: string[]) =>
      paths.map((path) => `// ${path}\n\n${added[path]}`).join("\n");
    const base = folders.examples;
    expect(await read("dialog", folder)).toBe(
      getAdded(`${base}/dialog-example.tsx`),
    );
    expect(await read("code-block", folder)).toBe(
      getAdded(
        `${base}/code-block-example/index.tsx`,
        `${base}/code-block-example/index.server.ts`,
      ),
    );
  },
);

test("a project without a stylesheet has its folders and its framework", async () => {
  await using _context = await startSignedIn();
  using folder = createProject("next");
  const source = await read("code-block", folder);
  expect(source).toContain("// components/code-block-example/index.tsx\n");
  expect(source).toContain('"use client";');
  // Here, add stops and asks for the stylesheet.
  rmSync(join(folder.path, "app/globals.css"));
  expect(await read("code-block", folder)).toBe(source);
});

test("the source has the aliases of the project, as add writes them", async () => {
  await using _context = await startSignedIn();
  using folder = createProject("vite");
  const components = "src/components/ui";
  const config: ProjectConfig = {
    format: 1,
    version: "2026-12-15",
    css: "src/index.css",
    earlier: [],
    folders: {
      examples: "src/components",
      components,
      styles: components,
      utils: `${components}/utils`,
    },
    endings: "remove",
    useClient: false,
    files: ["components/button.styles.ts", "components/button.tsx"],
  };
  folder.write("ariakit.json", formatConfig(config));
  folder.write(`${components}/button.styles.ts`, "");
  folder.write(
    `${components}/button.tsx`,
    `import { button } from "@/components/ui/button.styles";\n`,
  );
  const plan = await planAdd({
    project: folder.path,
    names: ["dialog"],
    client: "cli",
  });
  if (!plan.ok) throw new Error(plan.message);
  const path = "src/components/dialog-example.tsx";
  const added = plan.value.write.find((file) => file.path === path);
  expect(added?.text).toContain(`from "@/components/ui/button";`);
  expect(await read("dialog", folder)).toBe(`// ${path}\n\n${added?.text}`);
});

test("the source has the import paths when no file shows them", async () => {
  await using _context = await startSignedIn();
  using folder = createProject("vite");
  const chosen = chooseConfig({
    project: getProject(folder),
    manifest: { version: "2026-12-15", files: {}, items: {} },
    folders: { components: "src/ui" },
    imports: { components: "@/ui" },
  });
  if (!chosen.ok) throw new Error(chosen.message);
  folder.write("ariakit.json", formatConfig(chosen.value.config));
  expect(await read("dialog", folder)).toContain('from "@/ui/button";');
});

test("without a project, the source has the imports of most projects", async () => {
  await using _context = await startSignedIn();
  const source = await read("dialog");
  expect(source).toContain("// src/components/dialog-example.tsx\n");
  expect(source).toContain('from "./ui/button";');
});
