// Shows the source of a component as `add` writes it, so that a person or an
// agent knows the code before it is in the project.
import { getNeededIds } from "./compose/compose-version.ts";
import type { Model } from "./compose/model.ts";
import { createProjectComposer } from "./place-composed.ts";
import { getIds } from "./place-files.ts";
import type {
  ComposedDocs,
  DocsAnswer,
  FileId,
  Manifest,
  ProjectConfig,
} from "./protocol.ts";
import { defaultImports } from "./source.ts";

/** The files that some files import. */
function getImports({ files }: Manifest, ids: FileId[]) {
  return ids.flatMap((id) => Object.values(files[id]?.imports ?? {}));
}

/** The packages of the own files, and of all files that they need. */
function getPackages(manifest: Manifest, own: FileId[]) {
  const names = getNeededIds(own, manifest.files).flatMap((id) => {
    const { packages = [], devPackages = [] } = manifest.files[id] ?? {};
    return [...packages, ...devPackages];
  });
  return Object.fromEntries(
    [...new Set(names)].sort().flatMap((name) => {
      const range = manifest.packages[name];
      return range ? [[name, range]] : [];
    }),
  );
}

/** The names of the components that some files import, such as `button`. */
function getImportedNames(manifest: Manifest, ids: FileId[]) {
  const names = getImports(manifest, ids).flatMap(
    (id) => /^components\/([\w-]+)\.tsx$/.exec(id)?.[1] ?? [],
  );
  return [...new Set(names)].sort();
}

export interface ComposeDocsParams {
  answer: DocsAnswer;
  model: Model;
  config?: ProjectConfig | null;
}

/** Writes the source of an answer as it is in this project after an `add`. */
export async function composeDocs({
  answer,
  model,
  config,
}: ComposeDocsParams): Promise<ComposedDocs> {
  const { name, source, manifest } = answer;
  if (!source) return answer;
  const item = manifest.items[name];
  const isExample = item?.type === "example";
  const names = isExample
    ? getImportedNames(manifest, item.own)
    : [name.replace(/^ui\//, "")];
  const composer = createProjectComposer({
    model,
    manifest,
    settings: config ?? defaultImports,
    packages: [],
  });
  const { components: before = [], whole } = config ?? {};
  // A person without Ariakit Plus can read the free components of a project
  // that also has others.
  const isKnown = (name: string) => model.components.includes(name);
  const components = composer.add({
    components: before.filter(isKnown),
    names: names.filter(isKnown),
    whole,
  });
  const { version } = await composer.compose({ components, whole });
  const composed = version.manifest;
  if (isExample) {
    const examples = await composer.getExamples(source, composed);
    const ids = getIds(source);
    return {
      ...answer,
      model,
      source: Object.fromEntries(
        ids.map((id) => [id, examples.files[id] ?? ""]),
      ),
      manifest: {
        ...examples.manifest,
        packages: getPackages(examples.manifest, ids),
      },
    };
  }
  const own = composed.items[name]?.own ?? [];
  return {
    ...answer,
    model,
    source: Object.fromEntries(own.map((id) => [id, version.files[id] ?? ""])),
    manifest: { ...composed, packages: getPackages(composed, own) },
    components: getImportedNames(composed, own)
      .map((name) => `ui/${name}`)
      .filter((other) => other !== name),
  };
}
