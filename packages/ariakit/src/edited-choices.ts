import type { EditedAnswer } from "./change-files.ts";
import type { ErrorData } from "./protocol.ts";

const listFormat = new Intl.ListFormat("en");

export interface EditedChoice {
  answer: EditedAnswer;
  label: string;
  detail: string;
}

/** The two answers, also for the error when nobody can choose. */
export function getEditedChoices({
  edited,
}: ErrorData["EDITED"]): EditedChoice[] {
  const it = edited.length === 1 ? "it" : "them";
  // Both answers leave these as they are.
  const others = edited.filter(({ fits }) => !fits).map(({ name }) => name);
  const rest = others.length
    ? `, but ${listFormat.format(others)} must stay whole`
    : "";
  return [
    {
      answer: "keep",
      label: `Leave ${it} whole`,
      detail: "the project has the shared code twice",
    },
    {
      answer: "split",
      label: `Split ${it}`,
      detail: `the shared code moves out, and your lines stay${rest}`,
    },
  ];
}
