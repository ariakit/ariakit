import { assert, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const decomposedCafe = "cafe\u0301";
const decomposedCafet = `${decomposedCafe}t`;
const decomposedCafeteria = `${decomposedCafe}teria`;
const composedCafeteria = "caféteria";

// https://github.com/ariakit/ariakit/issues/6315
test.each([
  ["does not corrupt decomposed inline completion", decomposedCafe],
  [
    "does not drop completion characters after decomposed input",
    decomposedCafet,
  ],
])("%s", async (_, text) => {
  const combobox = page.getByRole("combobox", { name: "Your favorite drink" });
  const safeValues = [text, decomposedCafeteria, composedCafeteria];

  await combobox.click();
  await userEvent.keyboard(text);
  const input = combobox.element();
  assert.instanceOf(input, HTMLInputElement);
  expect(safeValues).toContain(input.value);

  await page.getByRole("button", { name: "Save" }).click();
  expect(safeValues).toContain(page.getByRole("status").element().textContent);
});

test("completes unaccented input against accented items", async () => {
  const combobox = page.getByRole("combobox", { name: "Your favorite drink" });

  await combobox.click();
  await userEvent.keyboard("cafe ");
  await expect.element(combobox).toHaveValue("cafe au lait");

  await page.getByRole("button", { name: "Save" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("cafe au lait");
});
