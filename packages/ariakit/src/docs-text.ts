import { extname } from "node:path";
import { getCwdArguments } from "./list-text.ts";
import { getCommand } from "./next-steps.ts";
import { getPackagesText } from "./optional-project.ts";
import type { OptionalProject } from "./optional-project.ts";
import type { Project } from "./project.ts";
import type { DocsAnswer, Manifest, Name } from "./protocol.ts";
import { getAddableComponents, getHelpers, placeSource } from "./source.ts";

/** What `ariakit docs <name> --json` prints as the value of its result. */
export interface DocsValue {
  version: string;
  /** The newest version. */
  latest: string;
  name: Name;
  /** Markdown. */
  docs: string;
  /**
   * From the path of each file to its text, as `add` would write them into this
   * project. Null when it needs Ariakit Plus.
   */
  source: Record<string, string> | null;
  /** The names of the components that an example uses. */
  components: Name[];
  /** From the npm name of each package that the source needs to its range. */
  packages: Record<string, string>;
}

export function getDocsValue(answer: DocsAnswer, project?: Project): DocsValue {
  const { version, latest, name, docs, components, manifest } = answer;
  return {
    version,
    latest,
    name,
    docs,
    source: placeSource(answer, project),
    components,
    packages: manifest.packages,
  };
}

/** The files as code blocks of Markdown, each with its path above it. */
export function getSourceText(files: Record<string, string>) {
  return Object.entries(files)
    .map(([path, text]) => {
      // Longer than each fence in the text.
      const lengths = [...text.matchAll(/`+/g)].map(([fence]) => fence.length);
      const fence = "`".repeat(Math.max(2, ...lengths) + 1);
      return `### ${path}

${fence}${extname(path).slice(1)}
${text.trimEnd()}
${fence}`;
    })
    .join("\n\n");
}

export interface GetDocsTextParams {
  value: DocsValue;
  manifest: Manifest;
  /** The value of `--cwd`. */
  cwd?: string;
  found: OptionalProject;
}

/** Says what to do with an example or a component. */
function getHint({ value, manifest, cwd }: GetDocsTextParams) {
  const { name, source } = value;
  const components = getAddableComponents({ ...value, manifest });
  const item = manifest.items[name];
  const getAddCommand = (...names: Name[]) =>
    getCommand("add", ...names, ...getCwdArguments(cwd));
  if (item?.type !== "example") {
    return source && `Add it with: ${getAddCommand(name)}`;
  }
  const helpers = source ? getHelpers({ manifest, components }, item) : [];
  // Only the name of the example brings its helpers, and `add` refuses an
  // example that is only to read.
  if (helpers.length && !item.readOnly) {
    return `Read this, and write your own code. Add the files that it uses with: ${getAddCommand(name)}`;
  }
  if (source && !item.readOnly) {
    const own = components.length
      ? `Or read it, write your own code, and add only its UI components with: ${getAddCommand(...components)}`
      : "Or read it, and write your own code.";
    return `Copy this example with: ${getAddCommand(name)}\n\n${own}`;
  }
  const parts = [
    item.readOnly,
    helpers.length > 0 &&
      `The command add does not bring ${helpers.join(", ")}, so write your own.`,
    components.length > 0 &&
      `Add the UI components with: ${getAddCommand(...components)}`,
  ];
  return parts.filter(Boolean).join(" ");
}

function getListText(title: string, names: string[]) {
  if (!names.length) return;
  return `## ${title}\n\n${names.map((name) => `- ${name}`).join("\n")}`;
}

/** The docs and the source as Markdown, with the next step at the end. */
export function getDocsText(params: GetDocsTextParams) {
  const { value, cwd, found } = params;
  const { docs, source, components, packages, version, latest } = value;
  const packageNames = Object.entries(packages).map(
    ([name, range]) => `${name}@${range}`,
  );
  const content = [
    docs,
    source
      ? `## Source\n\n${getSourceText(source)}`
      : `The source of this ${params.manifest.items[value.name]?.type ?? "example"} needs Ariakit Plus.`,
    // The docs can have a heading `Components` too.
    getListText("Components of the source", components),
    getListText("Packages of the source", packageNames),
  ];
  const footer = [
    getHint(params),
    getPackagesText(found),
    version !== latest &&
      `This project has the version ${version}. The newest version is ${latest}. Get it with: ${getCommand("update", ...getCwdArguments(cwd))}`,
  ].filter(Boolean);
  if (footer.length) {
    footer.unshift("---");
  }
  return [...content, ...footer].filter(Boolean).join("\n\n");
}
