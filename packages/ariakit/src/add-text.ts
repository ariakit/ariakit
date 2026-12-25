import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import { CONFIG_FILE } from "./config.ts";
import type { Plan } from "./protocol.ts";
import type { PlanOutcome } from "./run-plan.ts";

/** Rows with a name in front, such as `Styles    imported in src/index.css`. */
function getRows(rows: [name: string, text: string | undefined][]) {
  return rows
    .filter(([, text]) => text)
    .map(([name, text]) => `${name.padEnd(9)} ${text}`)
    .join("\n");
}

/** The files that a plan changes, one on each line. */
function getChangesText({ write, remove }: Plan) {
  return [
    ...write.map(
      ({ path, before }) => `  ${before == null ? "+" : "~"} ${path}`,
    ),
    ...remove.map(({ path }) => `  - ${path}`),
  ].join("\n");
}

function getInstallText({ plan, isDryRun, canInstall }: PlanOutcome) {
  if (!plan.install) return;
  const getTitle = () => {
    if (!isDryRun) return "Now install the packages:";
    if (canInstall) return "This would install the packages:";
    return "To install the packages, run:";
  };
  return [getTitle(), ...plan.install.commands].join("\n");
}

function getLicenseText({ project, items, write, folders }: Plan) {
  const path = posix.join(folders.components, "ariakit-license.txt");
  const isPlanned = write.some((file) => file.path === path);
  // An example without a component of ours brings no such file.
  const hasFile = isPlanned || existsSync(join(project, path));
  const names = items
    .filter(({ license }) => license === "Ariakit Plus")
    .map(({ name }) => name);
  if (!names.length) return hasFile ? `MIT, in ${path}` : "MIT";
  const text = `Ariakit Plus for ${names.join(", ")}`;
  return hasFile ? `${text}. MIT for all other files, in ${path}` : text;
}

/** The folder of our files. An example can come without any other file. */
function getFolder({ write, css, folders }: Plan) {
  const { examples, components, styles, utils } = folders;
  // An example can change these too.
  const shared = [css, CONFIG_FILE, posix.join(styles, "index.css")];
  const newFolders = write
    .filter(({ path }) => !shared.includes(path))
    .map(({ path }) => posix.dirname(path));
  const folder = [components, styles, utils].find((path) =>
    newFolders.includes(path),
  );
  return folder ?? examples;
}

/** Says what `add` did, or what it would do. */
export function getAddText(outcome: PlanOutcome) {
  const { plan, isDryRun, isInstalled } = outcome;
  const { items, write, css, folders, to, kept, notes } = plan;
  const names = items.map(({ name }) => name).join(", ");
  const settings = [css, CONFIG_FILE];
  const count = write.filter(({ path }) => !settings.includes(path)).length;
  const files = `${count} ${count === 1 ? "file" : "files"}`;
  const getTitle = () => {
    if (!count) return `${names}: all files are there already.`;
    const verb = isDryRun ? "This would add" : "Added";
    return `${verb} ${names} to ${getFolder(plan)} (${files}, version ${to})`;
  };
  const colorsPath = posix.join(folders.styles, "ui.css");
  const hasNewColors = write.some(({ path }) => path === colorsPath);
  const isCssChanged = write.some(({ path }) => path === css);
  // A file of the person can have the name of an example.
  const examples = items
    .flatMap(({ example }) => example ?? [])
    .filter((path) => !kept.includes(path));
  const urls = items.flatMap(({ url }) => url ?? []);
  const packages = Object.keys(plan.packages.missing).sort();
  const rows = getRows([
    ["Start at", examples.join(", ")],
    [
      "Kept",
      kept.length ? `${kept.join(", ")} (different from ours)` : undefined,
    ],
    ["Styles", isCssChanged ? `imported in ${css}` : undefined],
    ["Packages", isInstalled ? `added: ${packages.join(", ")}` : undefined],
    ["License", getLicenseText(plan)],
    ["Examples", [...new Set(urls)].join(", ")],
  ]);
  const parts = [
    `${getTitle()}\n${rows}`,
    isDryRun && getChangesText(plan),
    ...notes.map(({ message }) => message),
    !isInstalled && getInstallText(outcome),
    hasNewColors &&
      `To change the brand color, set --color-brand in ${css} after our import.`,
  ];
  return parts.filter(Boolean).join("\n\n");
}
