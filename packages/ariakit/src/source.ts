import { chooseImports } from "./choose-config.ts";
import { readComposedFiles } from "./own-files.ts";
import { placeFiles } from "./place-files.ts";
import { readDependencies } from "./project.ts";
import type { Project } from "./project.ts";
import type {
  ComposedDocs,
  DocsAnswer,
  FileId,
  Item,
  ProjectConfig,
} from "./protocol.ts";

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
  },
  endings: "remove",
  useClient: false,
};

interface PlaceCodeOptions {
  /** Our files that the project has, so that new imports look the same. */
  existing?: Record<FileId, string>;
  /** The names of all dependencies of the project. */
  packages?: string[];
}

function placeCode(
  answer: DocsAnswer,
  config: ImportConfig,
  { existing, packages = [] }: PlaceCodeOptions = {},
) {
  const { name, manifest, source } = answer;
  if (!source) return null;
  const files = placeFiles({
    manifest,
    files: source,
    folders: config.folders,
    imports: config.imports,
    endings: config.endings,
    useClient: config.useClient,
    packages,
    existing,
    examples: manifest.items[name]?.type === "example" ? [name] : [],
  });
  const entries = Object.entries(files).filter(([path]) =>
    /\.tsx?$/.test(path),
  );
  return Object.fromEntries(entries);
}

interface ConfiguredProject extends Pick<Project, "path" | "dependencies"> {
  config: ProjectConfig;
}

/** The files as the project with this `ariakit.json` imports the others. */
function placeConfigured(
  answer: DocsAnswer,
  { path, config, dependencies }: ConfiguredProject,
) {
  return placeCode(answer, config, {
    ...readComposedFiles(path, answer.manifest, config.folders),
    packages: Object.keys(dependencies),
  });
}

/**
 * The files of an example or a component, from the path of each one to its
 * text, as `add` would write them into this project. Null when it needs Plus.
 */
export function placeSource(answer: ComposedDocs, project?: Project) {
  const { version, model } = answer;
  if (!project || !model) return placeCode(answer, defaultImports);
  const { config } = project;
  if (!config) {
    return placeCode(answer, chooseImports({ project, version, model }));
  }
  return placeConfigured(answer, { ...project, config });
}

/**
 * The code as one text, with the path of each file above it. An agent chooses
 * the settings of a project without `ariakit.json` itself.
 */
export function getSource(
  answer: DocsAnswer,
  project?: Pick<Project, "path" | "config">,
) {
  const { path = "", config } = project ?? {};
  const files = config
    ? placeConfigured(answer, {
        path,
        config,
        dependencies: readDependencies(path),
      })
    : placeCode(answer, defaultImports);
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

/**
 * The files of ours that an example needs, and that no component brings. They
 * are for the server.
 */
export function getHelpers(
  { manifest }: Pick<DocsAnswer, "manifest">,
  item: Item,
) {
  const ids = item.own.flatMap((id) =>
    Object.values(manifest.files[id]?.imports ?? {}),
  );
  return [...new Set(ids)].filter(
    (id) => id.startsWith("utils/") && id.endsWith(".server.ts"),
  );
}
