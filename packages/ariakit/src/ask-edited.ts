// The question of `add` about edited code that must come apart.
import { isCancel } from "@clack/prompts";
import type { EditedAnswer } from "./change-files.ts";
import { getEditedChoices } from "./edited-choices.ts";
import type { ErrorData } from "./protocol.ts";
import { select } from "./select.ts";
import { StopError } from "./stop-signal.ts";
import { removeControls } from "./terminal.ts";

/**
 * Asks what happens with the edited code. When the person stops, the promise
 * rejects as after Ctrl+C.
 */
export async function askEdited(
  message: string,
  data: ErrorData["EDITED"],
  signal: AbortSignal,
): Promise<EditedAnswer> {
  const answer = await select<EditedAnswer | "cancel">({
    message: removeControls(message),
    options: [
      ...getEditedChoices(data).map(({ answer, label, detail }) => ({
        value: answer,
        label: removeControls(`${label}: ${detail}`),
      })),
      { value: "cancel", label: "Cancel, and write nothing" },
    ],
    signal,
  });
  signal.throwIfAborted();
  if (isCancel(answer) || answer === "cancel") {
    throw new StopError("SIGINT", "Stopped, and nothing was written.");
  }
  return answer;
}
