import { globSync, readFileSync, writeFileSync } from "node:fs";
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

function getLicense(path: string) {
  const text = readFileSync(join(path, "package.json"), "utf8");
  const { name, version } = JSON.parse(text);
  const [file] = globSync("{LICENSE,LICENCE,license,licence}*", { cwd: path });
  if (!file) {
    throw new Error(`The package ${name} has no license file: ${path}`);
  }
  const license = readFileSync(join(path, file), "utf8").trim();
  return `${name} ${version}\n\n${license}\n`;
}

/**
 * Builds the program into one file, with all npm packages in it, and writes the
 * licenses of these packages next to it. Returns the path of the program.
 */
export async function buildProgram(outDir: string) {
  const file = join(outDir, "index.js");
  const { output } = await build({
    input: join(packagePath, "src/index.ts"),
    platform: "node",
    transform: { target: "node22" },
    output: { file, format: "esm", codeSplitting: false },
  });
  const moduleIds = output.flatMap((chunk) =>
    chunk.type === "chunk" ? chunk.moduleIds : [],
  );
  const licenses = getPackagePaths(moduleIds).map(getLicense);
  const separator = `\n${"-".repeat(80)}\n\n`;
  writeFileSync(join(outDir, "licenses.txt"), licenses.join(separator));
  return file;
}

if (import.meta.main) {
  await buildProgram(join(packagePath, "dist"));
}
