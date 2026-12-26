import { chooseImports } from "./choose-config.ts";
import { readOwnFiles } from "./own-files.ts";
import { placeFiles } from "./place-files.ts";
import type { Project } from "./project.ts";
import type { DocsAnswer, FileId, Item, ProjectConfig } from "./protocol.ts";

/** How the files of a project import each other. */
export type ImportConfig = Pick<
  ProjectConfig,
  "folders" | "imports" | "endings" | "useClient"
>;

/** For a project without `ariakit.json`, and for no project. */
export const defaultImports: ImportConfig = {
  folders: {
    examples: "src/components",
    components: "src/components/ui",
    styles: "src/components/ui",
    utils: "src/components/ui/utils",
  },
  endings: "remove",
  useClient: false,
};

type ImportParams = ImportConfig &
  Partial<Pick<Parameters<typeof placeFiles>[0], "packages" | "existing">>;

function placeCode(answer: DocsAnswer, params: ImportParams) {
  const { name, manifest, source } = answer;
  if (!source) return null;
  const { packages = [], existing, ...config } = params;
  const files = placeFiles({
    manifest,
    files: source,
    folders: config.folders,
    imports: config.imports,
    endings: config.endings,
    useClient: config.useClient,
    packages,
    examples: manifest.items[name]?.type === "example" ? [name] : [],
    existing,
  });
  const entries = Object.entries(files).filter(([path]) =>
    /\.tsx?$/.test(path),
  );
  return Object.fromEntries(entries);
}

/**
 * The files of an example or a component, from the path of each one to its
 * text, as `add` would write them into this project. Null when it needs Plus.
 */
export function placeSource(answer: DocsAnswer, project?: Project) {
  if (!project) return placeCode(answer, defaultImports);
  const { path, config, dependencies } = project;
  const { manifest } = answer;
  return placeCode(answer, {
    ...(config ?? chooseImports({ project, manifest })),
    packages: Object.keys(dependencies),
    existing: config ? readOwnFiles(path, config, manifest) : undefined,
  });
}

/** The code as one text, with the path of each file above it. */
export function getSource(answer: DocsAnswer, imports: ImportConfig) {
  const files = placeCode(answer, imports);
  if (!files) return null;
  return Object.entries(files)
    .map(([path, text]) => `// ${path}\n\n${text}`)
    .join("\n");
}

/** Whether the code of a name is under the license of Ariakit Plus. */
export function isPlusSource({ name, manifest }: DocsAnswer) {
  const own = manifest.items[name]?.own ?? [];
  return own.some((id) => manifest.files[id]?.license === "Ariakit Plus");
}

type ComponentsAnswer = Pick<DocsAnswer, "manifest" | "components">;

/** The files that these components bring, with everything that they import. */
function getComponentFiles({ manifest, components }: ComponentsAnswer) {
  const ids = Object.keys(manifest.files) as FileId[];
  const found = new Set<FileId>();
  const visit = (id: FileId) => {
    if (found.has(id)) return;
    found.add(id);
    Object.values(manifest.files[id]?.imports ?? {}).forEach(visit);
  };
  for (const name of components) {
    const path = name.replace(/^ui\//, "components/");
    ids
      .filter((id) => id === `${path}.tsx` || id === `${path}.styles.ts`)
      .forEach(visit);
  }
  return found;
}

/**
 * The components of a name that the person can add. Without the source, the
 * person has no Ariakit Plus, so these are only the free ones.
 */
export function getAddableComponents({
  source,
  manifest,
  components,
}: ComponentsAnswer & { source: object | null }) {
  if (source) return components;
  return components.filter((name) => {
    const id: FileId = `components/${name.replace(/^ui\//, "")}.tsx`;
    return manifest.files[id]?.license !== "Ariakit Plus";
  });
}

/** The files of ours that an example needs, and that no component brings. */
export function getHelpers(answer: ComponentsAnswer, item: Item) {
  const found = getComponentFiles(answer);
  return item.files.filter(
    (id) => !id.startsWith("examples/") && !found.has(id),
  );
}
