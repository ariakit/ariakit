import { chooseImports } from "./choose-config.ts";
import { readOwnFiles } from "./own-files.ts";
import { placeFiles } from "./place-files.ts";
import type { Project } from "./project.ts";
import type { DocsAnswer, FileId, Item, ProjectConfig } from "./protocol.ts";

/** How the files of a project import each other. */
export type ImportConfig = Pick<
  ProjectConfig,
  "folders" | "endings" | "client"
>;

/** For no project. */
const defaultConfig: ImportConfig = {
  folders: {
    examples: "src/components",
    components: "src/components/ui",
    styles: "src/components/ui",
    utils: "src/components/ui/utils",
  },
  endings: "remove",
  client: false,
};

/** The imports that `add` writes in this project, also before the first one. */
export function getImportConfig(
  { manifest }: DocsAnswer,
  project?: Project,
): ImportConfig {
  if (!project) return defaultConfig;
  return project.config ?? chooseImports({ project, manifest });
}

/**
 * The files of an example or a component, from the path of each one to its
 * text, as `add` would write them into this project. Null when the example
 * needs Plus.
 */
export function placeSource(answer: DocsAnswer, project?: Project) {
  const { name, manifest, source } = answer;
  if (!source) return null;
  const { folders, endings, client } = getImportConfig(answer, project);
  const config = project?.config;
  const files = placeFiles({
    manifest,
    files: source,
    folders,
    endings,
    client,
    packages: Object.keys(project?.dependencies ?? {}),
    examples: manifest.items[name]?.type === "example" ? [name] : [],
    existing: config ? readOwnFiles(project.path, config, manifest) : undefined,
  });
  // Without the license.
  const entries = Object.entries(files).filter(([path]) =>
    /\.tsx?$/.test(path),
  );
  return Object.fromEntries(entries);
}

/** The code as one text, with the path of each file above it. */
export function getSource(answer: DocsAnswer, project?: Project) {
  const files = placeSource(answer, project);
  if (!files) return null;
  return Object.entries(files)
    .map(([path, text]) => `// ${path}\n\n${text}`)
    .join("\n");
}

/** Such as `MIT`. */
export function getLicense({ name, manifest }: DocsAnswer) {
  const own = manifest.items[name]?.own ?? [];
  const licenses = own.flatMap((id) => manifest.files[id]?.license ?? []);
  return [...new Set(licenses)].join(", ");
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

/** The files of ours that an example needs, and that no component brings. */
export function getHelpers(answer: ComponentsAnswer, item: Item) {
  const found = getComponentFiles(answer);
  return item.files.filter(
    (id) => !id.startsWith("examples/") && !found.has(id),
  );
}
