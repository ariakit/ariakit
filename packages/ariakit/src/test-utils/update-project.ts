import { globSync, mkdirSync, rmSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { formatConfig } from "../config.ts";
import { findFormatters } from "../format.ts";
import { LICENSE_TEXT, placeFiles, placeIndexCss } from "../place-files.ts";
import { readProject } from "../project.ts";
import type { FileId, Manifest, Plan, ProjectConfig } from "../protocol.ts";
import { projectConfigSchema } from "../protocol.ts";
import { getEndings } from "../tsconfig.ts";
import { getFiles, getVersion } from "./fixtures.ts";
import type { Version } from "./fixtures.ts";
import { createProject } from "./project.ts";
import type { TestFolder, TestProjectName } from "./project.ts";

const require = createRequire(import.meta.url);

/** The ids with everything that they need. */
export function getAllIds(manifest: Manifest, ids: FileId[]) {
  const result = new Set(ids);
  for (const id of result) {
    const { imports = {}, styles = [] } = manifest.files[id] ?? {};
    for (const other of [...Object.values(imports), ...styles]) {
      result.add(other);
    }
  }
  return [...result].sort();
}

export interface CreateUpdateProjectParams {
  name?: TestProjectName;
  version: Version;
  /** Each file gets everything that it needs. */
  ids: FileId[];
  folders?: ProjectConfig["folders"];
  /** Formatters that this package has too. The project gets a link to each. */
  installed?: string[];
}

export interface UpdateProject extends TestFolder {
  /** The path of one of our files. */
  getPath: (id: FileId) => string;
  readConfig: () => ProjectConfig;
  /** All files, but not the ones of packages. */
  readAll: () => Record<string, string>;
  /** Changes each file of ours, such as with a formatter. */
  change: (
    change: (text: string, path: string) => string | Promise<string>,
  ) => Promise<void>;
  /** Lets a formatter write our files, as `prettier --write` does. */
  format: (name: string) => Promise<void>;
  apply: (plan: Plan) => void;
  remove: (path: string) => void;
}

/** Creates a project with our files, as the first `add` leaves it. */
export function createUpdateProject({
  name = "vite",
  version,
  ids,
  folders = {
    examples: "src/components/examples",
    components: "src/components/ui",
    styles: "src/components/ui",
    utils: "src/components/ui/utils",
  },
  installed = [],
}: CreateUpdateProjectParams): UpdateProject {
  const folder = createProject(name);
  const packageJson = JSON.parse(folder.read("package.json"));
  // The template of Next.js has an older one than our files need.
  packageJson.devDependencies.typescript = "^6.0.0";
  for (const packageName of installed) {
    packageJson.devDependencies[packageName] = "*";
    const link = join(folder.path, "node_modules", packageName);
    mkdirSync(dirname(link), { recursive: true });
    const target = dirname(require.resolve(`${packageName}/package.json`));
    symlinkSync(target, link, "junction");
  }
  folder.write("package.json", `${JSON.stringify(packageJson, null, 2)}\n`);

  const project = readProject(folder.path);
  if (!project.ok) throw new Error(project.message);
  const { manifest } = getVersion(version);
  const files = getAllIds(manifest, ids);
  const config: ProjectConfig = {
    format: 1,
    version,
    css: "src/index.css",
    earlier: [],
    folders,
    endings: getEndings(folder.path, folders.components),
    client: project.value.framework === "next",
    files,
  };
  const texts = placeFiles({
    ...config,
    manifest,
    files: getFiles(version, files),
    packages: Object.keys(project.value.dependencies),
  });
  for (const [path, text] of Object.entries(texts)) {
    folder.write(path, text);
  }
  const indexCss = placeIndexCss({ manifest, files, folders });
  folder.write(`${folders.styles}/index.css`, indexCss);
  folder.write(`${folders.components}/ariakit-license.txt`, LICENSE_TEXT);
  folder.write("ariakit.json", formatConfig(config));

  const getPath = (id: FileId) => {
    const kind = id.slice(0, id.indexOf("/"));
    const parent = Object.entries(folders).find(([name]) => name === kind)?.[1];
    return `${parent}${id.slice(kind.length)}`;
  };
  const readConfig = () =>
    projectConfigSchema.parse(JSON.parse(folder.read("ariakit.json")));
  const change: UpdateProject["change"] = async (change) => {
    const files = readConfig().files.map(async (id) => {
      const path = getPath(id);
      folder.write(path, await change(folder.read(path), path));
    });
    await Promise.all(files);
  };
  const remove = (path: string) => rmSync(join(folder.path, path));
  return {
    ...folder,
    remove,
    [Symbol.dispose]: folder[Symbol.dispose],
    getPath,
    readConfig,
    change,
    readAll: () =>
      Object.fromEntries(
        globSync("**/*", {
          cwd: folder.path,
          withFileTypes: true,
          exclude: (entry) => entry.name === "node_modules",
        })
          .filter((entry) => entry.isFile())
          .map((entry) => join(entry.parentPath, entry.name))
          .map((path) => path.slice(folder.path.length + 1))
          .sort()
          .map((path) => [path, folder.read(path)]),
      ),
    async format(name) {
      const formatter = findFormatters(folder.path).find(
        (formatter) => formatter.name === name,
      );
      if (!formatter) throw new Error(`The project has no ${name}`);
      await change(async (text, path) => {
        // It can fail for a file, such as Biome for our CSS.
        return (await formatter.format(path, text)) ?? text;
      });
    },
    apply(plan) {
      for (const { path, text } of plan.write) {
        folder.write(path, text);
      }
      for (const { path } of plan.remove) {
        remove(path);
      }
    },
  };
}
