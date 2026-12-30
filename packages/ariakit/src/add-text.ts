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
  const { examples, components, styles } = folders;
  const newFolders = write
    .filter(({ path }) => ![css, CONFIG_FILE].includes(path))
    .map(({ path }) => posix.dirname(path));
  const isNew = (path: string) => newFolders.includes(path);
  return [components, styles].find(isNew) ?? examples;
}

/** Says what `add` did, or what it would do. */
export function getAddText(outcome: PlanOutcome & CwdOptions) {
  const { plan, isDryRun, isInstalled, cwd } = outcome;
  const { items, write, remove, css, to, kept, notes } = plan;
  const names = items.map(({ name }) => name).join(", ");
  const settings = [css, CONFIG_FILE];
  const count = write.filter(({ path }) => !settings.includes(path)).length;
  const files = `${count} ${count === 1 ? "file" : "files"}`;
  const getTitle = () => {
    if (!count) return `${names}: all files are there already.`;
    const verb = isDryRun ? "This would add" : "Added";
    return `${verb} ${names} to ${getFolder(plan)} (${files}, version ${to})`;
  };
  const stylesheet = write.find(({ path }) => path === css);
  const hasTheme = (text?: string | null) => !!text?.includes("--color-brand:");
  const hasNewTheme =
    hasTheme(stylesheet?.text) && !hasTheme(stylesheet?.before);
  // A file of the person can have the name of an example.
  const examples = items
    .flatMap(({ example }) => example ?? [])
    .filter((path) => !kept.includes(path));
  const isWritten = (path: string) => write.some((file) => file.path === path);
  const keptChanges = kept.filter(isWritten).join(", ");
  const keptFiles = kept.filter((path) => !isWritten(path)).join(", ");
  const urls = items.flatMap(({ url }) => url ?? []);
  const packages = Object.keys(plan.packages.missing).sort();
  const rows = getRows([
    [
      examples.length > 1 ? "Examples" : "Example",
      examples.length
        ? `${examples.join(", ")} (import it in a page to see it)`
        : undefined,
    ],
    ["Changed", keptChanges && `${keptChanges} (with your changes)`],
    ["Kept", keptFiles && `${keptFiles} (different from ours)`],
    ["Deleted", remove.map(({ path }) => path).join(", ")],
    ["Styles", stylesheet ? `imported in ${css}` : undefined],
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
    hasNewTheme &&
      `To change the brand color, set another --color-brand in ${css}.`,
  ];
  return parts.filter(Boolean).join("\n\n");
}
