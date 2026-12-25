import type { Project } from "../project.ts";
import type {
  DocsAnswer,
  FileId,
  Item,
  ListAnswer,
  ListItem,
  Name,
} from "../protocol.ts";
import { getImportConfig, getLicense, getSource } from "../source.ts";
import { removeControls } from "../terminal.ts";
import type { AnswerText } from "./answer.ts";
import {
  addNotice,
  count,
  getCall,
  getLimitedText,
  joinBlocks,
} from "./answer.ts";
import { getByteLength, MAX_ANSWER_BYTES, splitText } from "./pages.ts";

/** An agent loads it with the list of tools. Codex keeps 512 characters. */
export const INSTRUCTIONS =
  "Ariakit has React components and examples, styled with Tailwind CSS. Use these tools when the user wants a part of a user interface, such as a dialog, tabs, a table, a checkbox, a tooltip, or an app shell. Call list first, then read, then add. Read an example, write your own component from it, and add the components that it uses. The first call can answer with a sign-in link. Show the link to the user, and call the tool again after they allowed it.";

export const LIST_DESCRIPTION =
  'List the Ariakit examples and components for React. Call it first, and once. Without a group, it returns all names and titles. With a group, such as "dialog", it also says when to use each one. The group "ui" has the components alone, without an example. Pass a name from this list to read or add.';

export const READ_DESCRIPTION =
  'Read one Ariakit example or component for React. The part "docs" explains when to use it, its components and props, and its accessibility. The part "source" is the code. Read the docs before you write your own code with an Ariakit component. To put the components into the project, call add. Do not copy them by hand.';

/** For a person who starts the server in a terminal, where it only waits. */
export function getTerminalText(siteUrl: string) {
  const url = new URL("/install/", siteUrl);
  return `Your editor starts this server. See ${url}`;
}

function getAddCall(names: Name[], project = "<folder of the app>") {
  return getCall("add", { names, project });
}

function getVersionText(
  { version, latest }: Pick<ListAnswer, "version" | "latest">,
  project?: Pick<Project, "config">,
) {
  if (version !== latest) {
    return `Ariakit ${version}, the version of this project (the newest is ${latest})`;
  }
  if (project && !project.config) {
    return `Ariakit ${version}, the newest version, because this project has no ariakit.json`;
  }
  return `Ariakit ${version}`;
}

// -----------------------------------------------------------------------------
// list
// -----------------------------------------------------------------------------

function getItemText({ name, title, plus, readOnly, use }: ListItem) {
  const marks = [plus && "needs Ariakit Plus", readOnly && "only to read"];
  const mark = marks.filter(Boolean).join(", ");
  // Only in a list of one group, as `use` itself.
  const details = use ? [use, readOnly].filter(Boolean).join(" ") : "";
  return `${name}: ${title}${mark && ` (${mark})`}${details && `\n  ${details}`}\n`;
}

export interface GetListTextParams {
  answer: ListAnswer;
  group?: string;
  project?: Pick<Project, "path" | "config">;
  notice?: string;
}

export function getListText({
  answer,
  group,
  project,
  notice,
}: GetListTextParams) {
  const { items, groups } = answer;
  const examples = items.filter(({ type }) => type === "example").length;
  const total = [
    examples && count(examples, "example"),
    items.length - examples && count(items.length - examples, "component"),
  ];
  const version = getVersionText(answer, project);
  const title = group
    ? `${version}. The group "${group}":`
    : `${version}: ${total.filter(Boolean).join(" and ")}, as "name: title".`;
  const header = [
    title,
    !group &&
      'Call list with a group, such as "dialog", to see when to use each one.',
    answer.version !== answer.latest &&
      "The newest version can have more names. They come with an update.",
  ];
  const firstCall = getCall("read", {
    name: items[0]?.name ?? group,
    project: project?.path,
  });
  const groupNames = Object.keys(groups).join(", ");
  const next = group
    ? "Call list without a group for all names."
    : `Call list with a group to see the rest: ${groupNames}`;
  const text = getLimitedText({
    header: header.filter(Boolean).join("\n"),
    body: items.map(getItemText).join(""),
    cut: `The list is longer than one answer. ${next}`,
    footer: group ? `To read one: ${firstCall}` : undefined,
    notice,
  });
  return removeControls(text);
}

// -----------------------------------------------------------------------------
// read
// -----------------------------------------------------------------------------

type ComponentsAnswer = Pick<DocsAnswer, "manifest" | "components">;

/** The files that these components bring, with everything that they import. */
function getComponentFiles({ manifest, components }: ComponentsAnswer) {
  const ids = Object.keys(manifest.files) as FileId[];
  const found = new Set<FileId>();
  const visit = (id: FileId) => {
    if (found.has(id)) return;
    found.add(id);
    Object.values(manifest.files[id]?.imports ?? {}).forEach(visit);
  };
  for (const name of components) {
    const path = name.replace(/^ui\//, "components/");
    ids
      .filter((id) => id === `${path}.tsx` || id === `${path}.styles.ts`)
      .forEach(visit);
  }
  return found;
}

/** The files of ours that an example needs, and that no component brings. */
export function getHelpers(answer: ComponentsAnswer, item: Item) {
  const found = getComponentFiles(answer);
  return item.files.filter(
    (id) => !id.startsWith("examples/") && !found.has(id),
  );
}

function getExampleHint(answer: DocsAnswer, item: Item, project?: string) {
  const { name, components } = answer;
  const hint =
    "This example is for you to read. Write your own component from it.";
  const helpers = getHelpers(answer, item);
  // Only the name of the example brings its helpers, and add refuses an example
  // that is only to read.
  if (helpers.length && !item.readOnly) {
    return `${hint} To get the files that it uses: ${getAddCall([name], project)}`;
  }
  const missing =
    helpers.length &&
    `The tool add does not bring ${helpers.join(", ")}, so write your own.`;
  const add =
    components.length &&
    `To get the components that it uses: ${getAddCall(components, project)}`;
  return [hint, missing, add].filter(Boolean).join(" ");
}

function getHint(answer: DocsAnswer, item: Item, project?: string) {
  if (item.type === "example") return getExampleHint(answer, item, project);
  return `To get it: ${getAddCall([answer.name], project)}`;
}

export interface GetReadTextParams {
  answer: DocsAnswer;
  part: "docs" | "source";
  page: number;
  /** The code has the imports that `add` writes in it. */
  project?: Project;
  siteUrl: string;
  notice?: string;
}

export function getReadText({
  answer,
  part,
  page,
  project,
  siteUrl,
  notice,
}: GetReadTextParams): AnswerText {
  const { name, manifest, docs } = answer;
  const item = manifest.items[name];
  if (!item) throw new Error(`The answer has no item ${name}`);
  const path = project?.path;
  const hint = getHint(answer, item, path);
  const config = getImportConfig(answer, project);
  // The source stays as it is, with each of its characters.
  const content =
    part === "docs" ? removeControls(docs) : getSource(answer, project);
  if (content == null) {
    const docsCall = getCall("read", { name, project: path });
    const message = `The source of "${name}" needs Ariakit Plus. Its docs are free: ${docsCall}`;
    const text = removeControls(addNotice(joinBlocks(message, hint), notice));
    return { text, isError: true };
  }

  const packages = Object.entries(manifest.packages).map(
    ([packageName, range]) => `${packageName}@${range}`,
  );
  const getHeader = (partText = "") => {
    const lines = [
      `${getVersionText(answer, project)}. The ${part} of the ${item.type} "${name}"${partText}.`,
      item.use,
      item.url && `Page: ${new URL(item.url, siteUrl)}`,
      packages.length > 0 && `Packages: ${packages.join(", ")}`,
      part === "source" && `License: ${getLicense(answer)}`,
      item.readOnly,
      config.client ? (item.note?.next ?? item.note?.any) : item.note?.any,
    ];
    return removeControls(lines.filter(Boolean).join("\n"));
  };
  const getNextCall = (nextPage: number) =>
    getCall("read", { name, part, page: nextPage, project: path });
  const sourceHint =
    part === "docs"
      ? `The code: ${getCall("read", { name, part: "source", project: path })}`
      : undefined;
  const lastFooter = [hint, sourceHint].filter(Boolean).join("\n");
  // The numbers of the parts are not known yet, so this takes long ones.
  const longFooter = `Next part: ${getNextCall(999)}`;
  const footerBytes = Math.max(
    getByteLength(lastFooter),
    getByteLength(longFooter),
  );
  const rest = joinBlocks(getHeader(", part 999 of 999"), "-", "-");
  const reserved = getByteLength(addNotice(rest, notice)) + footerBytes;
  const parts = splitText(content, MAX_ANSWER_BYTES - reserved);
  const text = parts[page - 1];
  if (text == null) {
    const lastCall = getNextCall(parts.length);
    const message = `There is no part ${page} of the ${part} of "${name}". The last one: ${lastCall}`;
    return { text: removeControls(addNotice(message, notice)), isError: true };
  }
  const header = getHeader(
    parts.length > 1 ? `, part ${page} of ${parts.length}` : "",
  );
  const footer =
    page < parts.length ? `Next part: ${getNextCall(page + 1)}` : lastFooter;
  // The text keeps its own end, so that all parts together are the content.
  const end = removeControls(addNotice(footer, notice));
  return { text: `${header}\n\n${text}\n${end}` };
}
