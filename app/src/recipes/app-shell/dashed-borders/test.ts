import { expect, test } from "vitest";
import { page } from "vitest/browser";

// The decision band spans the full width between two Prose columns, and the
// column after it continues the note.
test("spaces a heading after a full band like a heading after a paragraph", async () => {
  const afterParagraph = getComputedStyle(
    page.getByRole("heading", { name: "Tasks" }).element(),
  ).marginTop;
  expect(afterParagraph).not.toBe("0px");
  await expect
    .poll(() =>
      getComputedStyle(
        page.getByRole("heading", { name: "Notes" }).element(),
      ).getPropertyValue("margin-top"),
    )
    .toBe(afterParagraph);
});
