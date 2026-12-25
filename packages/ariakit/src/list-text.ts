import { getCommand } from "./next-steps.ts";
import { getPackagesText } from "./optional-project.ts";
import type { OptionalProject } from "./optional-project.ts";
import type { ListAnswer, ListItem } from "./protocol.ts";

/** The arguments that let a printed command read the same project. */
export function getCwdArguments(cwd: string | undefined) {
  return cwd == null ? [] : ["--cwd", cwd];
}

function getItemText({ name, title, plus, readOnly, use }: ListItem) {
  const marks = [plus && "Ariakit Plus", readOnly && "only to read"];
  const mark = marks.filter(Boolean).join(", ");
  const text = `  ${name}: ${title}${mark ? ` (${mark})` : ""}`;
  // Only the list of one group has the sentences.
  if (!use) return text;
  return [text, use, readOnly].filter(Boolean).join("\n    ");
}

export interface GetListTextParams {
  answer: ListAnswer;
  group?: string;
  /** The value of `--cwd`. */
  cwd?: string;
  found: OptionalProject;
}

/** The names and titles in their groups, as plain text. */
export function getListText({ answer, group, cwd, found }: GetListTextParams) {
  const { groups, items, version, latest } = answer;
  const cwdArguments = getCwdArguments(cwd);
  const parts: string[] = [];
  for (const [name, { title }] of Object.entries(groups)) {
    const texts = items.filter((item) => item.group === name).map(getItemText);
    if (!texts.length) continue;
    parts.push([`${title} (group ${name})`, ...texts].join("\n"));
  }
  parts.push(
    group
      ? `Read one with: ${getCommand("docs", ...cwdArguments)} <name>`
      : `See when to use each one with: ${getCommand("list", ...cwdArguments)} <group>`,
  );
  const packagesText = getPackagesText(found);
  if (packagesText) {
    parts.push(packagesText);
  }
  if (version !== latest) {
    parts.push(
      `This project has the version ${version}. The newest version can have more names. Get it with: ${getCommand("update", ...cwdArguments)}`,
    );
  }
  return parts.join("\n\n");
}
