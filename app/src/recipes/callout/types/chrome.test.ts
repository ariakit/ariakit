import { expect, test } from "vitest";
import { page } from "vitest/browser";

// The title of each type is its type word, which comes before the body.
const notes = [
  "NoteThe import runs in the background. You can leave this page.",
  "TipDrag a file onto the page to add it to the project.",
  "ImportantEach project keeps its files for 30 days after you delete them.",
  "WarningThe link works for anyone who has it, also outside your team.",
  "CautionArchived projects stop their scheduled jobs.",
];

test("starts each note with the word of its type", () => {
  expect(
    page
      .getByRole("note")
      .elements()
      .map((note) => note.textContent),
  ).toEqual(notes);
});
