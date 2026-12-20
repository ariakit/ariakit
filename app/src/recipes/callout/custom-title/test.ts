import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("says the type word before a custom title and in a hidden title", async () => {
  const tip = page.getByRole("note").first();
  const note = page.getByRole("note").last();
  await expect.element(tip.getByText("Match the card radius")).toBeVisible();
  await expect.element(tip).toMatchTextContent(/^Tip: Match the card radius/);
  await expect
    .element(note)
    .toMatchTextContent(/^NoteChanges to the team name/);
  // The hidden title stays in the accessibility tree in a box of one pixel.
  const title = getBox(note.getByText("Note"));
  expect(title.height).toBeLessThanOrEqual(1);
});
