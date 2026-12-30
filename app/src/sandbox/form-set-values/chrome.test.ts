import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows the restored value after setValues rejects a change", async () => {
  await page.getByRole("button", { name: "Shorten" }).click();
  await expect.element(page.getByText("Rejected: 1")).toBeVisible();
  await expect.element(page.getByText(/^Code:/)).toHaveTextContent("Code: ABC");
  await expect
    .element(page.getByRole("textbox", { name: "Code" }))
    .toHaveValue("ABC");
});
