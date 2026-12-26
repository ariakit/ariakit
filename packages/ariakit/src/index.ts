#!/usr/bin/env node
import http from "node:http";
import { Socket } from "node:net";
import { Command, CommanderError } from "commander";
import type { Failure } from "./api.ts";
import { exit } from "./exit.ts";
import { getFileFailure } from "./file-failure.ts";
import { getCommand, getNextStep } from "./next-steps.ts";
import { StopError } from "./stop-signal.ts";
import { formatJson, removeControls } from "./terminal.ts";
import { installUrl, version } from "./version.ts";

interface CommandModule {
  /** Adds the arguments, the options, and the action. */
  configure: (command: Command) => void;
}

interface CommandEntry {
  summary: string;
  load: () => Promise<CommandModule>;
}

const commands: Record<string, CommandEntry> = {
  login: {
    summary: "Sign in to your Ariakit account",
    load: () => import("./commands/login.ts"),
  },
  logout: {
    summary: "End the login of this machine",
    load: () => import("./commands/logout.ts"),
  },
  list: {
    summary: "Show the names of all examples and UI components",
    load: () => import("./commands/list.ts"),
  },
  docs: {
    summary: "Print the docs and the source of an example or a UI component",
    load: () => import("./commands/docs.ts"),
  },
  add: {
    summary: "Add examples and UI components to a project",
    load: () => import("./commands/add.ts"),
  },
  update: {
    summary: "Move the UI components of a project to the newest version",
    load: () => import("./update-command.ts"),
  },
  mcp: {
    summary: "Start the MCP server for your editor (requires Ariakit Plus)",
    load: () => import("./mcp/command.ts"),
  },
};

const args = process.argv.slice(2);

for (const stream of [process.stdout, process.stderr]) {
  // The help ends as usual when its reader is gone, such as `head`. For a file,
  // an error is a full disk, and then the help fails. `getStopSignal` does more
  // for the commands.
  if (stream instanceof Socket) {
    stream.on("error", () => {});
  }
}

const program = new Command("ariakit")
  .description("Add Ariakit examples and UI components to your project")
  .version(version)
  .addHelpText(
    "after",
    `
Start with this command:
  ${getCommand("add", "dialog")}

Exit codes:
  0    all done
  1    something is wrong, and nothing was written
  2    a person must act first, such as sign in
  130  you stopped it with Ctrl+C

More: ${installUrl}`,
  )
  .showHelpAfterError(`For help, run: ${getCommand("--help")}`)
  // Each command copies this setting when it is added.
  .exitOverride();

for (const [name, { summary, load }] of Object.entries(commands)) {
  const command = program
    .command(name)
    .summary(summary)
    .description(summary)
    .showHelpAfterError(`For help, run: ${getCommand(name, "--help")}`);
  // Load only what this run may need. `ariakit help add` needs `add` too.
  if (!args.includes(name)) continue;
  const { configure } = await load();
  configure(command);
}

/** Commander only shows the help for a wrong name after `help`. */
function checkHelpName() {
  const [first, name] = args.filter((arg) => !arg.startsWith("-"));
  if (first !== "help") return;
  if (!name) return;
  if (Object.hasOwn(commands, name)) return;
  program.error(`error: unknown command '${name}'`);
}

/** `fetch` does not use a proxy without this. */
function useProxy() {
  try {
    // Older versions of Node.js, such as 22, do not have it.
    http.setGlobalProxyFromEnv?.();
  } catch {
    // The address can have a password, so the message does not have it.
    const message = `The address of the proxy in HTTP_PROXY or HTTPS_PROXY is not valid. It must start with http:// or https://. A special character in the password must be encoded, such as %23 for #.`;
    throw new Error(message);
  }
}

// `--help` and `--version` need no network.
program.hook("preAction", useProxy);

function getFailure(message: string): Failure {
  return { ok: false, code: "REQUEST", message };
}

async function fail(failure: Failure) {
  if (args.includes("--json")) {
    console.log(formatJson(failure));
  }
  await exit(1);
}

/** The person can forget the command, as in `ariakit dialog`. */
function printAddCommand({ code }: CommanderError) {
  const [name] = args;
  if (!name || args.length > 1) return;
  if (code !== "commander.unknownCommand") return;
  console.error(
    `If it is an example or a UI component, run: ${getCommand("add", name)}`,
  );
}

try {
  checkHelpName();
  if (args.length) {
    await program.parseAsync();
  } else {
    // Commander sees a call without a command as an error.
    program.outputHelp();
  }
} catch (error) {
  if (error instanceof CommanderError) {
    // Commander printed the text for a person already.
    printAddCommand(error);
    if (error.exitCode) {
      await fail(getFailure(error.message.replace(/^error: /, "")));
    }
  } else if (error instanceof StopError) {
    // Without a `Result`, because nothing happened.
    console.error(error.message);
    await exit(error.exitCode);
  } else {
    const fileFailure = getFileFailure(error);
    const failure =
      fileFailure ??
      getFailure(error instanceof Error ? error.message : String(error));
    console.error(`error: ${removeControls(failure.message)}`);
    if (fileFailure) {
      console.error(getNextStep(fileFailure));
    }
    await fail(failure);
  }
}
