import { existsSync, globSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "rolldown";

const packagePath = join(import.meta.dirname, "..");

/** The folders of the npm packages that these modules are from. */
function getPackagePaths(moduleIds: string[]) {
  const paths = new Set<string>();
  for (const id of moduleIds) {
    const [path] =
      /^.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+/.exec(id) ?? [];
    if (!path) continue;
    paths.add(path);
  }
  return [...paths].sort();
}

function getTitle(path: string) {
  const text = readFileSync(join(path, "package.json"), "utf8");
  const { name, version } = JSON.parse(text);
  return `${name} ${version}`;
}

function getLicense(path: string) {
  const [file] = globSync("{LICENSE,LICENCE,license,licence}*", { cwd: path });
  if (!file) {
    throw new Error(
      `The package ${getTitle(path)} has no license file: ${path}`,
    );
  }
  return readFileSync(join(path, file), "utf8").trim();
}

/**
 * The npm packages that are built into the files of another one, such as
 * `ajv 8.18.0`. The program that built them wrote the path of each file into a
 * comment, such as
 * `//#region ../../node_modules/.pnpm/ajv@8.18.0/node_modules/ajv/dist/core.js`.
 */
function getInnerPackages(code: string) {
  const pattern = /^\s*\/\/(.*)\bnode_modules\/((?:@[^/\s]+\/)?[^/\s]+)\//gm;
  return Array.from(
    code.matchAll(pattern),
    ([text, folder = "", name = ""]) => {
      // A package can have others after its version: `a@1.0.0_b@2.0.0`.
      const [, version] = /@(\d[^/_(]*)[^/]*\/$/.exec(folder) ?? [];
      if (!version) {
        throw new Error(`This path has no version of ${name}: ${text.trim()}`);
      }
      return { name, title: `${name} ${version}` };
    },
  );
}

/** The licenses of the packages in these modules, by their titles. */
function getLicenses(moduleIds: string[]) {
  const licenses = new Map<string, string>();
  for (const path of getPackagePaths(moduleIds)) {
    const title = getTitle(path);
    licenses.set(title, getLicense(path));
    const ids = moduleIds.filter((id) => getPackagePaths([id]).includes(path));
    const inner = ids.flatMap((id) =>
      getInnerPackages(readFileSync(id, "utf8")),
    );
    inner.sort((a, b) => a.name.localeCompare(b.name));
    for (const { name, title: innerTitle } of inner) {
      // These have no license in the files of the other package.
      const innerPath = join(packagePath, "node_modules", name);
      if (!existsSync(innerPath) || getTitle(innerPath) !== innerTitle) {
        throw new Error(
          `${title} contains ${innerTitle}. Set this version in the devDependencies of this package, for its license.`,
        );
      }
      licenses.set(`${innerTitle}, in ${title}`, getLicense(innerPath));
    }
  }
  return licenses;
}

function buildFile(source: string, file: string) {
  return build({
    input: join(packagePath, "src", source),
    platform: "node",
    transform: { target: "node22" },
    output: { file, format: "esm", codeSplitting: false },
  });
}

/**
 * Builds the program into one file, with all npm packages in it, and writes the
 * licenses of these packages next to it. Returns the path of the program.
 */
export async function buildProgram(outDir: string) {
  const file = join(outDir, "index.js");
  const { output } = await buildFile("index.ts", file);
  // The program starts this file as a process of its own.
  await buildFile("format-worker.ts", join(outDir, "format-worker.js"));
  const moduleIds = output.flatMap((chunk) =>
    chunk.type === "chunk" ? chunk.moduleIds : [],
  );
  const licenses = Array.from(
    getLicenses(moduleIds),
    ([title, license]) => `${title}\n\n${license}\n`,
  );
  const separator = `\n${"-".repeat(80)}\n\n`;
  writeFileSync(join(outDir, "licenses.txt"), licenses.join(separator));
  return file;
}

if (import.meta.main) {
  await buildProgram(join(packagePath, "dist"));
}
