import { getCommand } from "../next-steps.ts";
import type { AddOptions, Plan } from "../protocol.ts";
import { addNotice, getCall, getLimitedText, joinBlocks } from "./answer.ts";

export const ADD_DESCRIPTION =
  "Add Ariakit components to a React project. It creates the component files with everything that they need, and one import in the stylesheet of the project. For the name of an example, it adds the components that the example uses, and not the example. It never replaces a file. It does not install npm packages: the answer has the command, and you run it next.";

function getPathList(title: string, paths: string[]) {
  if (!paths.length) return;
  return [title, ...paths].join("\n");
}

/** What a person must know about a plan. */
function getNotes({ notes }: Plan) {
  return notes
    .map(({ path, message }) => (path ? `${path}: ${message}` : message))
    .join("\n");
}

/** Everything that a plan does to files. */
function getChanges(plan: Plan) {
  const { write } = plan;
  const created = write.filter(({ before }) => before == null);
  const changed = write.filter(({ before }) => before != null);
  return joinBlocks(
    getNotes(plan),
    getPathList(
      "New files:",
      created.map(({ path }) => path),
    ),
    getPathList(
      "Changed files:",
      changed.map(({ path }) => path),
    ),
  );
}

/** `title` says why the agent runs the commands, and ends before the folder. */
function getInstallText({ install, project }: Plan, title: string) {
  if (!install) return;
  return [`${title} ${project}:`, ...install.commands].join("\n");
}

const cutFiles = "There are more files than one answer can have.";

function isExample({ name }: Plan["items"][number]) {
  return !name.startsWith("ui/");
}

/** What the agent does with an example, because `add` does not write it. */
function getExampleText({ items, project }: Plan) {
  const [first, ...rest] = items.filter(isExample).map(({ name }) => name);
  if (!first) return;
  const call = getCall("read", { name: first, part: "source", project });
  const text = `This tool does not write the file of an example, because an example is for you to read. Write your own component from it: ${call}`;
  // One call for each name does not fit into an answer with many names.
  return rest.length ? `${text}\nDo the same for: ${rest.join(", ")}` : text;
}

/** What a person runs in the terminal in place of this tool. */
export function getAddCommand({
  names,
  project,
  css,
  folders = {},
}: Omit<AddOptions, "client" | "signal">) {
  return getCommand(
    "add",
    ...names,
    "--cwd",
    project,
    ...(css ? ["--css", css] : []),
    ...Object.entries(folders).flatMap(([kind, path]) => [
      "--folder",
      `${kind}=${path}`,
    ]),
  );
}

export function getAddText(plan: Plan, notice?: string) {
  const { project, from, to, items, css, write, kept } = plan;
  const names = new Intl.ListFormat("en").format(
    items.map((item) =>
      isExample(item) ? `the components of ${item.name}` : item.name,
    ),
  );
  if (!write.length) {
    const text = joinBlocks(
      `Nothing to add. ${project} has ${names} already (Ariakit ${to}).`,
      getInstallText(plan, "Some npm packages are missing. Run this in"),
      getExampleText(plan),
    );
    return addNotice(text, notice);
  }
  const licenses = new Set(items.map(({ license }) => license));
  return getLimitedText({
    header: `Added ${names} to ${project} (Ariakit ${to}, license: ${[...licenses].join(", ")}).`,
    body: joinBlocks(
      getChanges(plan),
      getPathList("Files that were there, and did not change:", kept),
    ),
    cut: cutFiles,
    footer: joinBlocks(
      getInstallText(plan, "Now install the npm packages. Run this in"),
      from == null
        ? `For another brand color, set --color-brand in ${css}, after the import of the Ariakit styles. Do not change the Ariakit files for it.`
        : undefined,
      getExampleText(plan),
    ),
    notice,
  });
}
