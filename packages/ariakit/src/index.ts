#!/usr/bin/env node
import { Command, CommanderError } from "commander";
import type { Result } from "./protocol.ts";
import { version } from "./version.ts";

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
    summary: "Show the names of all examples and components",
    load: () => import("./commands/list.ts"),
  },
  docs: {
    summary: "Print the docs and the source of an example or a component",
    load: () => import("./commands/docs.ts"),
  },
  add: {
    summary: "Add examples and components to a project",
    load: () => import("./commands/add.ts"),
  },
  update: {
    summary: "Move the component files of a project to the newest version",
    load: () => import("./update-command.ts"),
  },
  mcp: {
    summary: "Start the MCP server, which editors run",
    load: () => import("./mcp/command.ts"),
  },
};

const args = process.argv.slice(2);

const program = new Command("ariakit")
  .description("Add Ariakit examples and components to your project")
  .version(version)
  // Each command copies this setting when it is added.
  .exitOverride();

for (const [name, { summary, load }] of Object.entries(commands)) {
  const command = program.command(name).summary(summary).description(summary);
  // Load only what this run can need. `ariakit help add` needs `add` too.
  if (!args.includes(name)) continue;
  const { configure } = await load();
  configure(command);
}

try {
  await program.parseAsync();
} catch (error) {
  if (!(error instanceof CommanderError)) throw error;
  // Commander printed the text already, but only for a person.
  if (error.exitCode && args.includes("--json")) {
    const message = error.message.replace(/^error: /, "");
    const result: Result<never> = { ok: false, code: "REQUEST", message };
    console.log(JSON.stringify(result));
  }
  process.exitCode = error.exitCode;
}
