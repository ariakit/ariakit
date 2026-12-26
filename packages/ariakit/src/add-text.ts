import { posix } from "node:path";
import { CONFIG_FILE } from "./config.ts";
import { getCwdArguments } from "./list-text.ts";
import { getCommand } from "./next-steps.ts";
import type { CwdOptions } from "./output.ts";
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

/** Most of our files are free, so only Plus needs a line. */
function getLicenseText({ items }: Plan) {
  const names = items
    .filter(({ license }) => license === "Ariakit Plus")
    .map(({ name }) => name);
  if (!names.length) return;
  return `Ariakit Plus for ${names.join(", ")}`;
}

/** The command that shows how to use what is there now. */
function getDocsCommand([item, other]: Plan["items"], cwd?: string) {
  const args = ["docs", ...getCwdArguments(cwd)];
  if (other) return `${getCommand(...args)} <name>`;
  return item && getCommand(...args, item.name);
}

/** The folder of our files. An example can come without a component. */
function getFolder({ write, css, folders }: Plan) {
  const { examples, components, styles, utils } = folders;
  // An example can change these too.
  const shared = [css, CONFIG_FILE, posix.join(styles, "index.css")];
  const newFolders = write
    .filter(({ path }) => !shared.includes(path))
    .map(({ path }) => posix.dirname(path));
  const folder = [components, styles].find((path) => newFolders.includes(path));
  if (folder) return folder;
  // Somebody can delete only a helper, and add it again.
  const hasOther = newFolders.some((path) => path !== utils);
  return newFolders.length && !hasOther ? utils : examples;
}

/** Says what `add` did, or what it would do. */
export function getAddText(outcome: PlanOutcome & CwdOptions) {
  const { plan, isDryRun, isInstalled, cwd } = outcome;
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
    [
      examples.length > 1 ? "Examples" : "Example",
      examples.length
        ? `${examples.join(", ")} (import it in a page to see it)`
        : undefined,
    ],
    [
      "Kept",
      kept.length ? `${kept.join(", ")} (different from ours)` : undefined,
    ],
    ["Styles", isCssChanged ? `imported in ${css}` : undefined],
    ["Packages", isInstalled ? `added: ${packages.join(", ")}` : undefined],
    ["License", getLicenseText(plan)],
    ["Docs", examples.length ? undefined : getDocsCommand(items, cwd)],
    ["Website", [...new Set(urls)].join(", ")],
  ]);
  const parts = [
    `${getTitle()}\n${rows}`,
    isDryRun && getChangesText(plan),
    ...notes.map(({ message }) => message),
    !isInstalled && getInstallText(outcome),
    hasNewColors &&
      `To change the brand color, add this to ${css} after our import:\n  :root { --color-brand: #c2410c; }`,
  ];
  return parts.filter(Boolean).join("\n\n");
}
