import { rmSync } from "node:fs";
import { join } from "node:path";
import { formatConfig } from "../config.ts";
import { findFormatters } from "../format.ts";
import { createProjectComposer, placeComposedPath } from "../place-composed.ts";
import { readProject } from "../project.ts";
import type { FileId, Plan, ProjectConfig } from "../protocol.ts";
import { projectConfigSchema } from "../protocol.ts";
import { placeStylesheet } from "../stylesheet.ts";
import { getEndings } from "../tsconfig.ts";
import { getModel, getVersion } from "./fixtures.ts";
import type { Version } from "./fixtures.ts";
import {
  getFakeEslint,
  getFakePrettier,
  linkFormatter,
} from "./format-project.ts";
import { createProject, readAll } from "./project.ts";
import type { TestFolder, TestProjectName } from "./project.ts";

export interface CreateUpdateProjectParams {
  name?: TestProjectName;
  version: Version;
  /** The names of the components, such as `button`. */
  components: string[];
  folders?: ProjectConfig["folders"];
  imports?: ProjectConfig["imports"];
  /** Formatters that this package has too. The project gets a link to each. */
  installed?: string[];
}

export interface UpdateProject extends TestFolder {
  /** The paths of our files at the start. */
  paths: string[];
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
export async function createUpdateProject({
  name = "vite",
  version,
  components,
  folders = {
    examples: "src/components/examples",
    components: "src/components/ui",
    styles: "src/components/ui",
  },
  imports,
  installed = [],
}: CreateUpdateProjectParams): Promise<UpdateProject> {
  const folder = createProject(name);
  const packageJson = JSON.parse(folder.read("package.json"));
  for (const packageName of installed) {
    packageJson.devDependencies[packageName] = "*";
    linkFormatter(folder.path, packageName);
  }
  folder.write("package.json", `${JSON.stringify(packageJson, null, 2)}\n`);

  const project = readProject(folder.path);
  if (!project.ok) throw new Error(project.message);
  const versionData = getVersion(version);
  const settings = {
    folders,
    ...(imports && { imports }),
    endings: getEndings(folder.path, folders.components),
    useClient: project.value.framework === "next",
  };
  const composer = createProjectComposer({
    model: getModel(versionData),
    manifest: versionData.manifest,
    settings,
    packages: Object.keys(project.value.dependencies),
  });
  const composed = await composer.compose({ components });
  for (const [path, text] of Object.entries(composed.texts)) {
    folder.write(path, text);
  }
  const css = name === "next" ? "app/globals.css" : "src/index.css";
  const getPath = (id: FileId) => placeComposedPath(id, folders);
  const text = placeStylesheet({
    css: folder.read(css),
    path: css,
    styles: composed.version.styleOrder.map(getPath),
    globals: composed.version.globals,
  });
  folder.write(css, text);
  const config: ProjectConfig = {
    format: 1,
    version,
    css,
    ...settings,
    components: composed.version.components,
  };
  folder.write("ariakit.json", formatConfig(config));
  const paths = Object.keys(composed.texts);
  const readConfig = () =>
    projectConfigSchema.parse(JSON.parse(folder.read("ariakit.json")));
  const change: UpdateProject["change"] = async (change) => {
    const files = paths.map(async (path) => {
      folder.write(path, await change(folder.read(path), path));
    });
    await Promise.all(files);
  };
  const remove = (path: string) => rmSync(join(folder.path, path));
  return {
    ...folder,
    paths,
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
