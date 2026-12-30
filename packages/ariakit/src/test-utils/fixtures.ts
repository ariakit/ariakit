import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { joinModels, modelSchema } from "../compose/model.ts";
import type { Model } from "../compose/model.ts";
import type { FileId } from "../protocol.ts";
import {
  manifestSchema,
  versionDocsSchema,
  versionFilesSchema,
  versionGuidesSchema,
  versionListSchema,
} from "../protocol.ts";

export const TEST_NOTICE = "This is a local version of Ariakit.";

export const fixturesPath = join(import.meta.dirname, "../../fixtures");

const versionsPath = join(fixturesPath, "versions");

/**
 * As the server makes it. The one of the program is in a module with `using`,
 * which Node.js 22 does not know, and `test-package.ts` runs there too.
 */
function getHash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** The first version of the fixtures, and the second one, which is newer. */
export const versions = ["2026-12-01", "2026-12-15"] as const;

export type Version = (typeof versions)[number];

export const versionList = versionListSchema.parse(
  readJson(join(versionsPath, "versions.json")),
);

/** Reads one version of the fixtures. `plus` has the files of Plus examples. */
export function getVersion(version: Version) {
  const path = join(versionsPath, version);
  const plusFiles = globSync("plus/**/*.json", { cwd: path }).map((file) =>
    versionFilesSchema.parse(readJson(join(path, file))),
  );
  // Git for Windows writes other line breaks, and the manifest has the hash of
  // the text in the repository.
  const model = readFileSync(join(path, "model.json"), "utf8");
  const modelTexts: ModelTexts = { free: model.replaceAll("\r\n", "\n") };
  return {
    manifest: manifestSchema.parse(readJson(join(path, "manifest.json"))),
    files: versionFilesSchema.parse(readJson(join(path, "files.json"))),
    docs: versionDocsSchema.parse(readJson(join(path, "docs.json"))),
    guides: versionGuidesSchema.parse(readJson(join(path, "guides.json"))),
    plus: versionFilesSchema.parse(Object.assign({}, ...plusFiles)),
    modelTexts,
  };
}

/** The text of each part of a model, as the server saves it. */
export interface ModelTexts {
  free: string;
  plus?: string;
}

export type VersionData = ReturnType<typeof getVersion>;

/** The whole model of a version. */
export function getModel({ modelTexts: { free, plus } }: VersionData): Model {
  const [first, second] = [free, plus].map((text) =>
    text ? modelSchema.parse(JSON.parse(text)) : undefined,
  );
  if (!first) throw new Error("The version has no model");
  return second ? joinModels(first, second) : first;
}

/** Changes a version, so that these components need Ariakit Plus in it. */
export function lockComponents(
  version: VersionData,
  names: string[],
): VersionData {
  if (!names.length) return version;
  const { manifest } = version;
  const items = { ...manifest.items };
  const files = { ...manifest.files };
  for (const name of names) {
    const item = items[`ui/${name}`];
    const id: FileId = `components/${name}.tsx`;
    const info = files[id];
    if (!item || !info) throw new Error(`There is no ui/${name}`);
    items[`ui/${name}`] = { ...item, plus: true };
    files[id] = { ...info, license: "Ariakit Plus" };
  }
  const model = getModel(version);
  const modules = names.map((name) => `components/${name}.ariakit.react.tsx`);
  const pick = (isPlus: boolean) => {
    const isPart = (module: string) => modules.includes(module) === isPlus;
    const part: Model = {
      ...model,
      modules: model.modules.filter(isPart),
      units: model.units.filter(({ module }) => isPart(module)),
      components: model.components.filter(
        (name) => names.includes(name) === isPlus,
      ),
      // The free part has all that a free component could use.
      ...(isPlus && { externals: {}, css: [], publicNames: [], publicCss: [] }),
    };
    return JSON.stringify(part);
  };
  const modelTexts = { free: pick(false), plus: pick(true) };
  const models = {
    free: getHash(modelTexts.free),
    plus: getHash(modelTexts.plus),
  };
  return {
    ...version,
    manifest: { ...manifest, items, files, models },
    modelTexts,
  };
}

/** Changes a version, so that a component has another name in it. */
export function renameComponent(
  version: VersionData,
  from: string,
  to: string,
): VersionData {
  const rename = (text: string) =>
    text
      .replaceAll(`components/${from}.`, `components/${to}.`)
      .replaceAll(`"ui/${from}"`, `"ui/${to}"`);
  const model = modelSchema.parse(
    JSON.parse(rename(JSON.stringify(getModel(version)))),
  );
  const components = model.components
    .map((name) => (name === from ? to : name))
    .sort();
  const free = JSON.stringify({ ...model, components });
  const manifest = manifestSchema.parse(
    JSON.parse(rename(JSON.stringify(version.manifest))),
  );
  return {
    ...version,
    manifest: { ...manifest, models: { free: getHash(free) } },
    modelTexts: { free },
  };
}
