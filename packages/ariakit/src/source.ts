import { chooseImports } from "./choose-config.ts";
import { placeFiles } from "./place-files.ts";
import type { Project } from "./project.ts";
import type { DocsAnswer, ProjectConfig } from "./protocol.ts";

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
 * The code of an example or a component, with the path of each file above it.
 * Null when it needs Plus.
 */
export function getSource(
  { name, manifest, source }: DocsAnswer,
  { folders, endings, client }: ImportConfig,
) {
  if (!source) return null;
  const files = placeFiles({
    manifest,
    files: source,
    folders,
    endings,
    client,
    packages: [],
    examples: manifest.items[name]?.type === "example" ? [name] : [],
  });
  return Object.entries(files)
    .filter(([path]) => /\.tsx?$/.test(path))
    .map(([path, text]) => `// ${path}\n\n${text}`)
    .join("\n");
}

/** Such as `MIT`. */
export function getLicense({ name, manifest }: DocsAnswer) {
  const own = manifest.items[name]?.own ?? [];
  const licenses = own.flatMap((id) => manifest.files[id]?.license ?? []);
  return [...new Set(licenses)].join(", ");
}
