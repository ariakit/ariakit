import type { Command } from "commander";

/** The stand-in of a command that nobody wrote yet. */
export function configure(command: Command) {
  command
    .allowExcessArguments()
    .allowUnknownOption()
    .action(() => command.error(`error: ${command.name()} is not ready yet`));
}
