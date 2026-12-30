import type { Command } from "commander";
import { jsonOption, runCommand } from "../output.ts";
import type { JsonOptions } from "../output.ts";
import { continueSignIn } from "../sign-in.ts";

const help = `
Prints a link and a code. Open the link in a browser on any machine, and allow
the code. You can also create an account there.

In a terminal, the command waits for you. For an agent or a script, it ends with
exit code 2. Run it again after you allowed the code.`;

export function configure(command: Command) {
  command
    .option(...jsonOption)
    .addHelpText("after", help)
    .action(({ json }: JsonOptions) =>
      runCommand({
        json,
        run: (signal) => continueSignIn("cli", signal),
        getText: ({ email }) => `You are signed in as ${email}.`,
      }),
    );
}
