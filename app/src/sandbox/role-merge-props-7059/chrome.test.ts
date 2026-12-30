import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7059
test("an own __proto__ render prop does not remount the element", async () => {
  await userEvent.type(
    page.getByRole("textbox", { name: "Profile name" }),
    "Haz",
  );
  await expect
    .element(page.getByRole("textbox", { name: "Profile name" }))
    .toHaveValue("Haz");

  await page.getByRole("button", { name: "Refresh payload" }).click();

  await expect
    .element(page.getByRole("textbox", { name: "Profile name" }))
    .toHaveValue("Haz");
});
