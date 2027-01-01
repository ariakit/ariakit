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

test("checks a task with a click on its text", async () => {
  const group = page.getByRole("group", { name: "Tasks" });
  const draft = group.getByRole("checkbox", { name: "Draft the launch email" });
  const text = group.getByText("Draft the launch email");
  await expect.element(draft).not.toBeChecked();
  const { x, y, width, height } = text.element().getBoundingClientRect();
  await text.click();
  await expect.element(draft).toBeChecked();
  await expect
    .element(text)
    .toHaveStyle({ textDecorationLine: "line-through" });
  expect(text.element().getBoundingClientRect()).toMatchObject({
    x,
    y,
    width,
    height,
  });
  await text.click();
  await expect.element(draft).not.toBeChecked();
});
