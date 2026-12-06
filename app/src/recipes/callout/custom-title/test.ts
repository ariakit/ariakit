import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("says the type word before a custom title and in a hidden title", () => {
  const [tip, note] = q.note.all();
  expect(tip).toHaveTextContent(/^Tip: Match the card radius/);
  expect(note).toHaveTextContent(/^NoteChanges to the team name/);
});
