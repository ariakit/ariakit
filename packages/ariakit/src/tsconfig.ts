import { createRequire } from "node:module";
import { dirname, isAbsolute, join, resolve, sep } from "node:path";
import { z } from "zod";
import { getFolders, readTextFile } from "./files.ts";
import { parseJson } from "./json.ts";
import type { ProjectConfig } from "./protocol.ts";

const tsConfigSchema = z.object({
  extends: z.union([z.string(), z.array(z.string())]).optional(),
  files: z.array(z.string()).optional(),
  include: z.array(z.string()).optional(),
  exclude: z.array(z.string()).optional(),
  references: z.array(z.object({ path: z.string() })).optional(),
  compilerOptions: z
    .object({ allowImportingTsExtensions: z.boolean().optional() })
    .optional(),
});

/** What we need from a `tsconfig.json` and from the ones that it extends. */
interface TsConfig {
  allowsEndings?: boolean;
  hasFiles?: boolean;
  /** Absolute, with `/`. */
  include?: string[];
  /** Absolute, with `/`. It only takes files out of `include`. */
  exclude?: string[];
  /** Absolute. */
  references: string[];
}

/** Undefined when a package is not installed. */
function resolveExtends(from: string, text: string) {
  if (text.startsWith(".") || isAbsolute(text)) {
    const path = resolve(dirname(from), text);
    return path.endsWith(".json") ? path : `${path}.json`;
  }
  const require = createRequire(from);
  for (const name of [text, `${text}.json`, `${text}/tsconfig.json`]) {
    try {
      const path = require.resolve(name);
      if (path.endsWith(".json")) return path;
    } catch {
      // The next name can be the right one.
    }
  }
  return;
}

/** Null when there is no file, or when nobody can read it. */
function readTsConfig(path: string, seen: string[] = []): TsConfig | null {
  if (seen.includes(path)) return null;
  const text = readTextFile(path);
  if (text == null) return null;
  let config: z.infer<typeof tsConfigSchema>;
  try {
    const { value } = parseJson(text, { comments: true });
    config = tsConfigSchema.parse(value);
  } catch {
    // TypeScript tells the person about it.
    return null;
  }
  const result: TsConfig = { references: [] };
  for (const name of [config.extends ?? []].flat()) {
    const basePath = resolveExtends(path, name);
    const base = basePath && readTsConfig(basePath, [...seen, path]);
    if (!base) continue;
    const { allowsEndings, hasFiles, include, exclude } = base;
    // A later one replaces only what it has itself.
    if (allowsEndings != null) {
      result.allowsEndings = allowsEndings;
    }
    if (hasFiles != null) {
      result.hasFiles = hasFiles;
    }
    if (include) {
      result.include = include;
    }
    if (exclude) {
      result.exclude = exclude;
    }
  }
  const { files, include, exclude, references = [], compilerOptions } = config;
  const allowsEndings = compilerOptions?.allowImportingTsExtensions;
  if (allowsEndings != null) {
    result.allowsEndings = allowsEndings;
  }
  if (files) {
    result.hasFiles = true;
  }
  const [project = path] = seen;
  const getPattern = (pattern: string) => {
    const name = pattern.replace("${configDir}", dirname(project));
    return resolve(dirname(path), name).split(sep).join("/");
  };
  if (include) {
    result.include = include.map(getPattern);
  }
  if (exclude) {
    result.exclude = exclude.map(getPattern);
  }
  // Without both, TypeScript takes all files in the folder of the project.
  if (path === project && !result.include && !result.hasFiles) {
    result.include = [getPattern("**/*")];
  }
  result.references = references.map((reference) => {
    const target = resolve(dirname(path), reference.path);
    return target.endsWith(".json") ? target : join(target, "tsconfig.json");
  });
  return result;
}

/** Whether a pattern has the path. Both are absolute, with `/`. */
function matches(pattern: string, path: string) {
  const lastPart = pattern.slice(pattern.lastIndexOf("/") + 1);
  // The name of a folder means all files in it.
  const glob = /[*?.]/.test(lastPart) ? pattern : `${pattern}/**/*`;
  const source = glob.replace(/\*\*\/|\*|\?|[^\w/]/g, (part) => {
    if (part === "**/") return "(?:[^/]+/)*";
    if (part === "*") return "[^/]*";
    if (part === "?") return "[^/]";
    return `\\${part}`;
  });
  return new RegExp(`^${source}$`).test(path);
}

function hasFile({ include = [], exclude = [] }: TsConfig, file: string) {
  if (!include.some((pattern) => matches(pattern, file))) return false;
  // Here, a pattern that has a folder also has all files in it.
  const paths = getFolders(file);
  return !exclude.some((pattern) =>
    paths.some((path) => matches(pattern, path)),
  );
}

/**
 * Whether the imports of our files keep their endings, such as
 * `./button.tsx`. Only the `tsconfig.json` that has the folder of our files
 * counts. In a new Vite project, it is behind a reference.
 */
export function getEndings(
  project: string,
  folder: string,
): ProjectConfig["endings"] {
  const root = readTsConfig(join(project, "tsconfig.json"));
  // Without endings, the imports work with each bundler.
  if (!root) return "remove";
  const file = resolve(project, folder, "button.tsx").split(sep).join("/");
  const configs = [root];
  for (const path of root.references) {
    const config = readTsConfig(path);
    if (!config) continue;
    configs.push(config);
  }
  const config = configs.find((config) => hasFile(config, file)) ?? root;
  return config.allowsEndings ? "keep" : "remove";
}
