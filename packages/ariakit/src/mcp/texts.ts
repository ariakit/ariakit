import { posix } from "node:path";
import { getNeededIds } from "../compose/compose-version.ts";
import type { Project } from "../project.ts";
import type {
  DocsAnswer,
  GuideAnswer,
  Item,
  ListAnswer,
  ListItem,
  Name,
} from "../protocol.ts";
import {
  defaultImports,
  getAddableComponents,
  getHelpers,
  isPlusSource,
  getSource,
} from "../source.ts";
import { removeControls } from "../terminal.ts";
import type { AnswerText } from "./answer.ts";
import {
  addNotice,
  count,
  getCall,
  getLimitedText,
  getUpdateSuggestion,
  GUIDE_HINT,
  joinBlocks,
} from "./answer.ts";
import { getByteLength, MAX_ANSWER_BYTES, splitText } from "./pages.ts";

/** An agent loads it with the list of tools. Codex keeps 512 characters. */
export const INSTRUCTIONS =
  "Ariakit has React components and examples, styled with Tailwind CSS. Use these tools when the user wants a part of a user interface, such as a dialog, tabs, a table, a checkbox, a tooltip, or an app shell. Call list first, then read, then add. The examples are to read, and add brings the components that they use. The first call can answer with a sign-in link. Show the link to the user, and call the tool again after they allowed it. Before you build a whole screen with Ariakit, call guide.";

export const LIST_DESCRIPTION =
  'List the Ariakit examples and UI components for React. Call it first, and once. Without a group, it returns all names and titles. With a group, such as "dialog", it also says when to use each one. The group "ui" has the UI components alone, without an example. Pass a name from this list to read or add.';

export const READ_DESCRIPTION =
  'Read one Ariakit example or UI component for React. The part "docs" explains when to use it, its components and props, and its accessibility. The part "source" is the code, as add writes it into the project. To put the components into the project, call add, which also brings their styles and helpers.';

export const GUIDE_DESCRIPTION =
  'Read a guide of Ariakit. Call it with the topic "design" once, before you design, build, or change a whole screen or page of an app with Ariakit components, also when the project does not have Ariakit yet. It has rules for what comes first, layout, content, navigation, actions, and words. It says nothing about colors, fonts, or single components.';

/** For a person who starts the server in a terminal, where it only waits. */
export function getTerminalText(siteUrl: string) {
  const url = new URL("/install/", siteUrl);
  return `Your editor starts this server. See ${url}`;
}

/** A project of an agent, of which only `ariakit.json` counts. */
export type VersionProject = Pick<Project, "path" | "config">;

function getAddCall(names: Name[], project?: VersionProject) {
  const { path = "<folder of the app>", config } = project ?? {};
  const isFirst = config === null;
  return getCall("add", {
    names,
    project: path,
    folders: isFirst ? { components: "<folder>" } : undefined,
    css: isFirst ? "<stylesheet>" : undefined,
    useClient: isFirst ? "<true or false>" : undefined,
  });
}

function getVersionText(
  { version, latest }: Pick<ListAnswer, "version" | "latest">,
  project?: VersionProject,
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
  project?: VersionProject;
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
    items.length - examples && count(items.length - examples, "UI component"),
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
    footer: joinBlocks(
      group ? `To read one: ${firstCall}` : undefined,
      project?.config ? GUIDE_HINT : undefined,
    ),
    notice,
  });
  return removeControls(text);
}

// -----------------------------------------------------------------------------
// guide
// -----------------------------------------------------------------------------

/** The whole guide. The build of a version checks that it fits. */
export function getGuideText({ text }: GuideAnswer, notice?: string) {
  return removeControls(addNotice(text.trimEnd(), notice));
}

// -----------------------------------------------------------------------------
// read
// -----------------------------------------------------------------------------

function getExampleHint(
  answer: DocsAnswer,
  item: Item,
  project?: VersionProject,
) {
  const { name, source } = answer;
  const components = getAddableComponents(answer);
  const hint = "This example is only to read, and add does not write it.";
  const helpers = source ? getHelpers(answer, item) : [];
  // Only the name of the example brings its helpers, and add refuses an example
  // that is only to read.
  if (helpers.length && !item.readOnly) {
    return `${hint} To get the files that it uses: ${getAddCall([name], project)}`;
  }
  const missing =
    helpers.length && `It also does not bring ${helpers.join(", ")}.`;
  const add =
    components.length &&
    `To get the UI components that it uses: ${getAddCall(components, project)}`;
  return [hint, missing, add].filter(Boolean).join(" ");
}

function getHint(answer: DocsAnswer, item: Item, project?: VersionProject) {
  if (item.type === "example") return getExampleHint(answer, item, project);
  if (!answer.source) return;
  return `To get it: ${getAddCall([answer.name], project)}`;
}

/** The other files with the code of a component. */
function getOtherFilesText({ manifest }: DocsAnswer, { type, own }: Item) {
  if (type !== "component") return;
  const ids = getNeededIds(own, manifest.files);
  const others = ids.filter((id) => !own.includes(id));
  if (!others.length) return;
  const names = others.map((id) => posix.basename(id)).join(", ");
  return `The code that it shares with others, which add writes too: ${names}`;
}

export interface GetReadTextParams {
  answer: DocsAnswer;
  part: "docs" | "source";
  page: number;
  /** The code has the imports of its `ariakit.json`. */
  project?: VersionProject;
  siteUrl: string;
  /** The one of `getUpdateSuggestion`, when this answer has it. */
  suggestion?: string;
  notice?: string;
}

/**
 * More than the head and the end of an answer usually need. An `add` between
 * two parts makes the head shorter. With its own size, the next part would then
 * start at another line, and the agent would miss some text.
 */
const RESERVED_BYTES = 2500;

export function getReadText({
  answer,
  part,
  page,
  project,
  siteUrl,
  suggestion,
  notice: ownNotice,
}: GetReadTextParams): AnswerText {
  const { name, manifest, docs } = answer;
  const item = manifest.items[name];
  if (!item) throw new Error(`The answer has no item ${name}`);
  const path = project?.path;
  const hint = getHint(answer, item, project);
  const imports = project?.config ?? defaultImports;
  const notice = joinBlocks(suggestion, ownNotice);
  const longNotice = joinBlocks(
    getUpdateSuggestion(answer, project),
    ownNotice,
  );
  // The source stays as it is, with each of its characters.
  const content =
    part === "docs" ? removeControls(docs) : getSource(answer, imports);
  if (content == null) {
    const docsCall = getCall("read", { name, project: path });
    const message = `The source of "${name}" needs Ariakit Plus. To read its docs, call ${docsCall}`;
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
      part === "source" && getOtherFilesText(answer, item),
      part === "source" && isPlusSource(answer) && "License: Ariakit Plus",
      item.readOnly,
      item.note?.any,
      item.note?.next && `In Next.js: ${item.note.next}`,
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
  // The next part has no suggestion, and it must start where this one ends.
  const reserved = getByteLength(addNotice(rest, longNotice)) + footerBytes;
  const partBytes = MAX_ANSWER_BYTES - Math.max(reserved, RESERVED_BYTES);
  const parts = splitText(content, partBytes);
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
