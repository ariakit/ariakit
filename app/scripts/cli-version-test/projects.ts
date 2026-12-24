/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import fs from "node:fs";
import { dirname, join, resolve } from "node:path";
import { placeFiles, placeIndexCss, placePath } from "ariakit/place-files";
import type { FileId, Folders, Item, Manifest, Name } from "ariakit/protocol";

const templatesDir = resolve(
  import.meta.dirname,
  "../../../packages/ariakit/fixtures/projects",
);

export interface TestVersion {
  manifest: Manifest;
  /** The text of all files, with those of the Plus examples. */
  files: Record<FileId, string>;
}

export type ProjectKind = "vite" | "next";

export interface Project {
  kind: ProjectKind;
  dir: string;
}

interface CreateProjectParams {
  kind: ProjectKind;
  dir: string;
  version: TestVersion;
  /** The path of the archive for each package that does not come from npm. */
  archives: Record<string, string>;
}

/** The examples that `add` writes. */
export function getExamples({ items }: Manifest) {
  return Object.entries(items).filter(
    ([, item]) => item.type === "example" && !item.readOnly,
  );
}

function getFolders(components: string): Folders {
  return {
    examples: components,
    components: `${components}/ui`,
    styles: `${components}/ui`,
    utils: `${components}/ui/utils`,
  };
}

function write(dir: string, path: string, text: string) {
  const file = join(dir, path);
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function removeEnding(path: string) {
  return path.replace(/\.tsx?$/, "");
}

interface ExamplePaths {
  name: Name;
  entry: string;
  /** The file that makes the props of the example. */
  server?: string;
}

function getExamplePaths(manifest: Manifest, folders: Folders) {
  return getExamples(manifest).map(([name, item]): ExamplePaths => {
    const getPath = (id: FileId) =>
      placePath({ id, manifest, folders, example: name });
    const server = getServerFile(name, item);
    return {
      name,
      entry: getPath(item.entry),
      server: server && getPath(server),
    };
  });
}

function getServerFile(name: Name, { note, own }: Item) {
  if (!note) return;
  const id: FileId = `examples/${name}.server.ts`;
  if (!own.includes(id)) throw new Error(`${name} has a note, but no ${id}`);
  return id;
}

/** One page for all examples, with the name in its address. */
function writeVitePages(dir: string, examples: ExamplePaths[]) {
  const getImport = (path: string) =>
    `import(${JSON.stringify(path.replace(/^src/, "."))})`;
  const pages = examples.map(({ name, entry, server }) => {
    const key = JSON.stringify(name);
    if (!server) return `  ${key}: lazy(() => ${getImport(entry)}),`;
    return `  ${key}: lazy(async () => {
    const { default: Example } = await ${getImport(entry)};
    const { load } = await ${getImport(server)};
    const props = load();
    return { default: () => <Example {...props} /> };
  }),`;
  });
  const text = `import { lazy, Suspense } from "react";
import type { ComponentType } from "react";

const pages: Record<string, ComponentType> = {
${pages.join("\n")}
};

export default function App() {
  const name = new URLSearchParams(window.location.search).get("name");
  const Page = pages[name ?? ""];
  if (!Page) return null;
  return (
    <div id="example">
      <Suspense>
        <Page />
      </Suspense>
    </div>
  );
}
`;
  write(dir, "src/App.tsx", text);
}

/** One server page for each example. */
function writeNextPages(dir: string, examples: ExamplePaths[]) {
  for (const { name, entry, server } of examples) {
    const from = JSON.stringify(`@/${removeEnding(entry)}`);
    const text = server
      ? `import Example from ${from};
import { load } from ${JSON.stringify(`@/${removeEnding(server)}`)};

async function getProps() {
  "use cache";
  return load();
}

export default async function Page() {
  const props = await getProps();
  return (
    <div id="example">
      <Example {...props} />
    </div>
  );
}
`
      : `import Example from ${from};

export default function Page() {
  return (
    <div id="example">
      <Example />
    </div>
  );
}
`;
    write(dir, `app/${name}/page.tsx`, text);
  }
}

const kinds = {
  vite: {
    folders: getFolders("src/components"),
    css: "src/index.css",
    endings: "keep",
    client: false,
    writePages: writeVitePages,
  },
  next: {
    folders: getFolders("components"),
    css: "app/globals.css",
    endings: "remove",
    client: true,
    writePages: writeNextPages,
  },
} as const;

/** The path of one of our CSS files from a stylesheet, such as `./ui/a.css`. */
function getCssPath(from: string, to: string) {
  const parts = from.split("/").slice(0, -1);
  const target = to.split("/");
  while (parts.length && parts[0] === target[0]) {
    parts.shift();
    target.shift();
  }
  return `${parts.map(() => "../").join("") || "./"}${target.join("/")}`;
}

function getFileIds(files: Record<FileId, string>) {
  // `Object.keys` has the type of any text.
  return Object.keys(files) as FileId[];
}

/**
 * Makes a new project from the template of its framework, with all of our files
 * and a page for each example.
 */
export function createProject({
  kind,
  dir,
  version: { manifest, files },
  archives,
}: CreateProjectParams): Project {
  const { folders, css, endings, client, writePages } = kinds[kind];
  fs.cpSync(join(templatesDir, kind), dir, { recursive: true });
  // Without it, lint reads the packages too.
  write(dir, ".gitignore", "node_modules\ndist\n.next\n");
  const packageJson = JSON.parse(
    fs.readFileSync(join(dir, "package.json"), "utf8"),
  );
  Object.assign(packageJson.dependencies, manifest.packages);
  write(dir, "package.json", `${JSON.stringify(packageJson, null, 2)}\n`);
  const examples = getExamplePaths(manifest, folders);
  const placed = placeFiles({
    manifest,
    files: getAddedFiles(manifest, files),
    folders,
    endings,
    client,
    packages: Object.keys({
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
    }),
    examples: examples.map(({ name }) => name),
  });
  for (const [path, text] of Object.entries(placed)) {
    write(dir, path, text);
  }
  const indexCss = `${folders.styles}/index.css`;
  const ids = getFileIds(files).filter((id) => !id.startsWith("examples/"));
  write(dir, indexCss, placeIndexCss({ manifest, files: ids, folders }));

  // Both projects have the stylesheet of the Next.js template, so that a color
  // of the page is the same in both.
  const globals = join(templatesDir, "next", kinds.next.css);
  const tailwind = '@import "tailwindcss";';
  const styles = fs.readFileSync(globals, "utf8");
  if (!styles.includes(tailwind)) throw new Error(`${globals} has no Tailwind`);
  const ours = `@import "${getCssPath(css, indexCss)}";`;
  write(dir, css, styles.replace(tailwind, `${tailwind}\n${ours}`));

  writePages(dir, examples);

  const settings = {
    overrides: Object.fromEntries(
      Object.entries(archives).map(([name, path]) => [name, `file:${path}`]),
    ),
    // Our packages can be a minute old after a release.
    minimumReleaseAgeExclude: ["@ariakit/*", "clava"],
    strictDepBuilds: false,
    // Turbopack does not read files outside of the project.
    enableGlobalVirtualStore: false,
  };
  // JSON is YAML too.
  write(dir, "pnpm-workspace.yaml", JSON.stringify(settings, null, 2));
  return { kind, dir };
}

/** Leaves out the examples that `add` refuses. */
function getAddedFiles(manifest: Manifest, files: Record<FileId, string>) {
  const own = getExamples(manifest).flatMap(([, item]) => item.own);
  const added = new Set<string>(own);
  return Object.fromEntries(
    Object.entries(files).filter(
      ([id]) => !id.startsWith("examples/") || added.has(id),
    ),
  );
}
