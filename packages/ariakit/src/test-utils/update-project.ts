import { rmSync } from "node:fs";
import { join } from "node:path";
import { formatConfig } from "../config.ts";
import { findFormatters } from "../format.ts";
import { placeFiles, placeIndexCss } from "../place-files.ts";
import { readProject } from "../project.ts";
import type { FileId, Manifest, Plan, ProjectConfig } from "../protocol.ts";
import { projectConfigSchema } from "../protocol.ts";
import { getEndings } from "../tsconfig.ts";
import { getFiles, getVersion } from "./fixtures.ts";
import type { Version } from "./fixtures.ts";
import {
  getFakeEslint,
  getFakePrettier,
  linkFormatter,
} from "./format-project.ts";
import { createProject, readAll } from "./project.ts";
import type { TestFolder, TestProjectName } from "./project.ts";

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
  imports?: ProjectConfig["imports"];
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

/**
 * Adds a package that takes the place of Prettier, as `getFakePrettier` says.
 */
export function addFakePrettier(
  { read, write }: Pick<TestFolder, "read" | "write">,
  format: string,
) {
  const packageJson = JSON.parse(read("package.json"));
  packageJson.devDependencies.prettier = "*";
  write("package.json", JSON.stringify(packageJson));
  for (const [path, text] of Object.entries(getFakePrettier(format))) {
    write(path, text);
  }
}

/** Installs a package that takes the place of ESLint. */
export function addFakeEslint(
  { read, write }: Pick<TestFolder, "read" | "write">,
  fix: string,
) {
  const packageJson = JSON.parse(read("package.json"));
  packageJson.devDependencies.eslint = "*";
  write("package.json", JSON.stringify(packageJson));
  for (const [path, text] of Object.entries(getFakeEslint(fix))) {
    write(path, text);
  }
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
  imports,
  installed = [],
}: CreateUpdateProjectParams): UpdateProject {
  const folder = createProject(name);
  const packageJson = JSON.parse(folder.read("package.json"));
  for (const packageName of installed) {
    packageJson.devDependencies[packageName] = "*";
    linkFormatter(folder.path, packageName);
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
    imports,
    endings: getEndings(folder.path, folders.components),
    useClient: project.value.framework === "next",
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
    readAll: () => readAll(folder),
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
