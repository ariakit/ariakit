import fs from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Model } from "ariakit/compose/model";
import {
  createProjectComposer,
  placeComposedPath,
} from "ariakit/place-composed";
import { placeFiles, placePath } from "ariakit/place-files";
import type { FileId, Folders, Item, Manifest, Name } from "ariakit/protocol";
import { placeStylesheet } from "ariakit/stylesheet";
import type { WholeFiles } from "../../../../app/src/lib/cli-version.ts";

const templatesDir = resolve(
  import.meta.dirname,
  "../../../ariakit/fixtures/projects",
);

export interface TestVersion {
  manifest: Manifest;
  /** The texts of all examples, with those of the Plus examples. */
  files: Record<FileId, string>;
  model: Model;
  whole: WholeFiles;
}

export type ProjectKind = "vite" | "next";

/**
 * How the project has our files: as `add` writes them, or with `whole` as they
 * are in the repository.
 */
export type ProjectLayout = "composed" | "whole";

export interface Project {
  /** For the output of the checks, such as `vite` or `vite, whole files`. */
  name: string;
  kind: ProjectKind;
  dir: string;
}

interface ProjectFiles {
  /** Our files, by their paths. */
  texts: Record<string, string>;
  /** What `placeFiles` writes. */
  examples: Pick<TestVersion, "manifest" | "files">;
  /** The paths of the CSS files, in the order of their imports. */
  styles: string[];
  globals?: string;
}

interface CreateProjectParams {
  kind: ProjectKind;
  layout?: ProjectLayout;
  /** The folder for all projects. */
  root: string;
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
  const getImport = (path: string) => `import("${path.replace(/^src/, ".")}")`;
  const pages = examples.map(({ name, entry, server }) => {
    if (!server) return `  "${name}": lazy(() => ${getImport(entry)}),`;
    return `  "${name}": lazy(async () => {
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
    const importExample = `import Example from "@/${removeEnding(entry)}";`;
    const text = server
      ? `${importExample}
import { load } from "@/${removeEnding(server)}";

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
      : `${importExample}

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
    useClient: false,
    writePages: writeVitePages,
  },
  next: {
    folders: getFolders("components"),
    css: "app/globals.css",
    endings: "remove",
    useClient: true,
    writePages: writeNextPages,
  },
} as const;

function getFileIds(files: Record<FileId, string>) {
  // `Object.keys` has the type of any text.
  return Object.keys(files) as FileId[];
}

/**
 * Makes a new project from the template of its framework, with all of our files
 * and a page for each example.
 */
export async function createProject({
  kind,
  layout = "composed",
  root,
  version: { manifest, files, model, whole },
  archives,
}: CreateProjectParams): Promise<Project> {
  const { folders, css, endings, useClient, writePages } = kinds[kind];
  const dir = join(root, layout === "whole" ? `${kind}-whole` : kind);
  fs.cpSync(join(templatesDir, kind), dir, { recursive: true });
  // Without it, lint reads the packages too, and Tailwind CSS the sets of
  // components.
  write(dir, ".gitignore", "node_modules\ndist\n.next\nsets\n");
  const packageJson = JSON.parse(
    fs.readFileSync(join(dir, "package.json"), "utf8"),
  );
  Object.assign(packageJson.dependencies, manifest.packages);
  write(dir, "package.json", `${JSON.stringify(packageJson, null, 2)}\n`);
  const examples = getExamplePaths(manifest, folders);
  const settings = { folders, endings, useClient };
  const packages = Object.keys({
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  });
  const exampleFiles = getAddedFiles(manifest, files);
  const compose = async (): Promise<ProjectFiles> => {
    const composer = createProjectComposer({
      model,
      manifest,
      settings,
      packages,
    });
    const { texts, version } = await composer.compose({
      components: model.components,
    });
    return {
      texts,
      examples: await composer.getExamples(exampleFiles, version.manifest),
      styles: version.styleOrder.map((id) => placeComposedPath(id, folders)),
      globals: version.globals,
    };
  };
  const getWhole = (): ProjectFiles => {
    const isExample = (id: FileId) => id.startsWith("examples/");
    const ownFiles = pickFiles(whole.texts, (id) => !isExample(id));
    const styles = whole.styleOrder.map((id) => placeComposedPath(id, folders));
    return {
      texts: {},
      examples: {
        manifest: { ...manifest, files: whole.infos },
        files: { ...ownFiles, ...exampleFiles },
      },
      styles,
    };
  };
  const project = layout === "whole" ? getWhole() : await compose();
  const placed = placeFiles({
    ...project.examples,
    ...settings,
    packages,
    examples: examples.map(({ name }) => name),
  });
  for (const [path, text] of Object.entries({ ...placed, ...project.texts })) {
    write(dir, path, text);
  }

  // Both projects have the stylesheet of the Next.js template, so that a color
  // of the page is the same in both.
  const globals = join(templatesDir, "next", kinds.next.css);
  const tailwind = '@import "tailwindcss";';
  const styles = fs.readFileSync(globals, "utf8");
  if (!styles.includes(tailwind)) throw new Error(`${globals} has no Tailwind`);
  const text = placeStylesheet({
    css: styles,
    path: css,
    styles: project.styles,
    globals: project.globals,
  });
  write(dir, css, text);

  writePages(dir, examples);

  const workspace = {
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
  write(dir, "pnpm-workspace.yaml", JSON.stringify(workspace, null, 2));
  const name = layout === "whole" ? `${kind}, whole files` : kind;
  return { name, kind, dir };
}

/** Leaves out the examples that `add` refuses. */
function getAddedFiles(manifest: Manifest, files: Record<FileId, string>) {
  const own = getExamples(manifest).flatMap(([, item]) => item.own);
  const added = new Set<string>(own);
  return pickFiles(files, (id) => !id.startsWith("examples/") || added.has(id));
}

function pickFiles(
  files: Record<FileId, string>,
  filter: (id: FileId) => boolean,
) {
  const result: Record<FileId, string> = {};
  for (const id of getFileIds(files)) {
    const text = files[id];
    if (text == null || !filter(id)) continue;
    result[id] = text;
  }
  return result;
}
