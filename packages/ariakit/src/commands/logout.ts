import type { Command } from "commander";
import { jsonOption, runCommand } from "../output.ts";
import type { JsonOptions } from "../output.ts";
import { signOut } from "../sign-out.ts";
import type { SignOutValue } from "../sign-out.ts";

function getText({ wasSignedIn, problem }: SignOutValue) {
  if (!wasSignedIn) return "This machine was not signed in.";
  if (!problem) return "This machine is signed out.";
  return `This machine is signed out, but the server did not end the login: ${problem}
Without use, it ends there after 30 days.`;
}

export function configure(command: Command) {
  command.option(...jsonOption).action(({ json }: JsonOptions) =>
    runCommand({
      json,
      run: async (signal) => {
        const value = await signOut("cli", signal);
        return { ok: true, value };
      },
      getText,
    }),
  );
}
