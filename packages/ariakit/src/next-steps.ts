import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import type { Failure } from "./api.ts";
import { getEditedChoices } from "./edited-choices.ts";
import { findPackageFolder, getFolders } from "./files.ts";
import { programCommand } from "./program-command.ts";
import type { ErrorData } from "./protocol.ts";
import { installUrl } from "./version.ts";

/** Quotes an argument only when a shell would change it. */
export function quote(argument: string) {
  if (/^[\w@:,./=+-]+$/.test(argument)) return argument;
  if (process.platform === "win32") {
    // A `\` at the end would keep the quote from closing.
    return `"${argument.replace(/\\+$/, "$&$&")}"`;
  }
  return `'${argument.replaceAll("'", `'\\''`)}'`;
}

function joinCommand(program: string, args: string[]) {
  return [program, ...args.map(quote)].join(" ");
}

/** A command to copy, such as `npx ariakit@latest add dialog`, or its start. */
export function getCommand(...args: string[]) {
  return joinCommand(programCommand, args);
}

/** Shared with the MCP server. Undefined when no name is similar. */
export function getSimilarText(similar: string[], kind: "names" | "groups") {
  if (!similar.length) return;
  return `Similar ${kind}: ${similar.slice(0, 5).join(", ")}`;
}

function joinLines(...lines: Array<string | false | undefined>) {
  return lines.filter(Boolean).join("\n");
}

function getOptionLines(option: string, values: string[]) {
  return values.map((value) => `  ${option} ${quote(value)}`);
}

/**
 * The packages are paths from the folder of the project, but `--cwd` starts at
 * the current folder.
 */
export function getPackagePaths(packages: string[], cwd: string) {
  const project = findPackageFolder(getFolders(resolve(cwd)));
  if (!project) return packages;
  return packages.map((path) => relative("", join(project, path)) || ".");
}

function getProjectText(
  { packages }: ErrorData["PROJECT"],
  command: string,
  cwd: string,
) {
  const text =
    "Run the command in the folder of your app, or name that folder with --cwd.";
  if (!packages?.length) return text;
  const file = command === "update" ? "an ariakit.json" : "React";
  return joinLines(
    text,
    `These packages of the monorepo have ${file}:`,
    ...getOptionLines("--cwd", getPackagePaths(packages, cwd)),
  );
}

function getRequirementText(
  { packages = [], url }: ErrorData["REQUIREMENT"],
  cwd: string,
) {
  if (!packages.length) {
    return url && `This guide of Tailwind CSS helps: ${url}`;
  }
  return joinLines(
    "These packages of the monorepo have Tailwind CSS. If your components are in one of them, run the command there:",
    ...getOptionLines("--cwd", getPackagePaths(packages, cwd)),
    url && `If not, this guide of Tailwind CSS helps: ${url}`,
  );
}

function getCssText({ found }: ErrorData["CSS"]) {
  if (!found.length) {
    return joinLines(
      'Add @import "tailwindcss"; to the stylesheet that your app loads, and then run the command again.',
      "If this stylesheet gets Tailwind CSS from another file, name it with --css.",
    );
  }
  // `ariakit.json` cannot have a path with one of these characters.
  const paths = found.filter((path) => !/["'\\]/.test(path));
  if (!paths.length) {
    return "Rename that stylesheet or its folder, and then run the command again.";
  }
  return joinLines(
    "Run the command again with the stylesheet that your app loads:",
    ...getOptionLines("--css", paths),
  );
}

function getPackagesText({ project, install }: ErrorData["PACKAGES"]) {
  if (!install) {
    return "Update these packages, and then run the command again.";
  }
  return joinLines(
    `Run this in ${project}, and then run the command again:`,
    ...install.commands.map((command) => `  ${command}`),
  );
}

function getConflictText({ conflicts }: ErrorData["CONFLICT"]) {
  const removed = conflicts.filter(({ kind }) => kind === "removed");
  const removedPaths = removed.map(({ path }) => path).join(", ");
  return joinLines(
    "Run the command again with --mine to keep your lines in all of these files, or with --new to take ours. For one file only, name it:",
    ...getOptionLines(
      "--mine",
      conflicts.map(({ path }) => path),
    ),
    removedPaths &&
      `The new version does not have these files, so --new deletes them: ${removedPaths}`,
  );
}

/** Whether a `CONFIG` error is about something in the code of the person. */
export function isCodeError({ message }: Failure) {
  return / (?:has a syntax error|would (?:have|import|lose|use) )|Choose the same side/.test(
    message,
  );
}

/** Whether a `CONFIG` error is about a Git conflict in `ariakit.json`. */
export function isGitConflict({ message }: Failure) {
  return message.startsWith("ariakit.json has a Git conflict ");
}

/**
 * What a person does next in the terminal, after the message of an error. The
 * MCP server has its own texts, because an agent calls tools.
 *
 * There is no default case, so TypeScript fails when a code has no text.
 */
export function getNextStep(
  failure: Failure,
  args = process.argv.slice(2),
): string {
  const { values, positionals } = parseArgs({
    args,
    options: { cwd: { type: "string" } },
    allowPositionals: true,
    // Each command has more options, and Commander checked all of them.
    strict: false,
  });
  const [command = "help"] = positionals;
  // For a command that must look at the same project.
  const folder = typeof values.cwd === "string" ? values.cwd : "";
  const cwd = folder ? ["--cwd", folder] : [];

  switch (failure.code) {
    case "SIGN_IN":
      return "Then run the command again.";
    case "UPGRADE":
      // The server knows the tag of the newest version.
      return `To use the newest version, run: ${joinCommand(failure.data.command, args)}`;
    case "LIMIT":
      return "Wait a minute, and then run the command again.";
    case "REQUEST": {
      // The message about an example that is only to read starts with its name.
      // The person can have used a link or an old name.
      const [, name] = /^([a-z\d/-]+): /.exec(failure.message) ?? [];
      if (command === "add" && name) {
        return `To read it, run: ${getCommand("docs", ...cwd, name)}`;
      }
      return `For help, run: ${getCommand(command, "--help")}`;
    }
    case "SERVER":
      return "Run the command again in a minute. If it fails again, tell us: https://github.com/ariakit/ariakit/issues";
    case "NETWORK":
      return "Check your network, and then run the command again.";
    case "NAME": {
      const { unknown, similar } = failure.data;
      // No group has a `/`, but most names have one.
      const name = unknown.find((name) => name.includes("/"));
      return joinLines(
        getSimilarText(similar, command === "list" ? "groups" : "names"),
        command === "list" &&
          name &&
          `To read an example or a UI component, run: ${getCommand("docs", ...cwd, name)}`,
        `For all names, run: ${getCommand("list", ...cwd)}`,
      );
    }
    case "NEEDS_UPDATE":
      return joinLines(
        `To update the project, run: ${getCommand("update", ...cwd)}`,
        "Then run the command again.",
      );
    case "VERSION":
      return 'Check the "version" in the ariakit.json of the project.';
    case "PROJECT":
      if (failure.message.endsWith(" is broken.")) {
        return "Fix that file, and then run the command again.";
      }
      return getProjectText(failure.data, command, folder);
    case "REQUIREMENT":
      return joinLines(
        getRequirementText(failure.data, folder),
        `What a project needs: ${installUrl}#requirements`,
      );
    case "CONFIG": {
      // The file is fine, but the person named another path.
      if (failure.message.startsWith("ariakit.json already has ")) {
        return "To use what is in that file, leave out --css, --folder, --import, --use-client, and --no-use-client.";
      }
      if (isCodeError(failure)) {
        return "Nothing was written. Then run the command again.";
      }
      if (isGitConflict(failure)) {
        return `To update the project, run: ${getCommand("update", ...cwd)}`;
      }
      // The first add has no such file yet, but one of its paths can be a link
      // out of the project.
      const withoutFile =
        command === "add"
          ? "choose paths in the project: --css <file> for the stylesheet, and --folder components=<path> and --folder examples=<path> for the folders"
          : "run add first";
      return `The first add writes ariakit.json, with the version and the folders of the project. Without that file, ${withoutFile}. Otherwise, check it, and then run the command again.`;
    }
    case "CSS":
      return getCssText(failure.data);
    case "EXISTS":
      return "Move or rename what is there, and then run the command again.";
    case "PACKAGES":
      return getPackagesText(failure.data);
    case "CONFLICT":
      return getConflictText(failure.data);
    case "EDITED":
      return joinLines(
        "Nothing was written. Run the command again with one of these:",
        ...getEditedChoices(failure.data).map(
          ({ answer, detail }) =>
            `  ${`--edited ${answer}`.padEnd(15)} ${detail}`,
        ),
      );
    case "CHANGED":
      return "Run the command again.";
    case "BUSY":
      return "Wait until it is done, and then run the command again.";
    case "INSTALL":
      return joinLines(
        "Look at the output of the package manager, and then run the command again.",
        "With --no-install, the command only writes the files and shows what to install.",
      );
    case "PLUS":
      return joinLines(
        `Ariakit Plus: ${failure.data.url}`,
        `Without Plus, this works: ${joinCommand(failure.data.command, cwd)}`,
        [
          "css",
          "folder",
          "import",
          "use-client",
          "no-use-client",
          "dry-run",
        ].some((option) => option in values) && "Add your other options to it.",
      );
    case "WRITE":
      // This message says what to do already.
      if (failure.message.includes("is not in UTF-8")) {
        return "Then run the command again.";
      }
      return joinLines(
        "Check the permissions and the free space of the disk, and then run the command again.",
        (command === "add" || command === "update") &&
          "If files could not be put back, restore them first. Use the copies that the message names. For a file without a copy, use Git.",
      );
  }
}
