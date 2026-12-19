import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each theme with its label, not its picture", async () => {
  const group = page.getByRole("radiogroup", { name: "Theme" });
  await expect
    .element(group.getByRole("radio", { name: "System" }))
    .toBeChecked();
  await group.getByText("Dark").click();
  await expect
    .element(group.getByRole("radio", { name: "Dark" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("radio", { name: "System" }))
    .not.toBeChecked();
});
