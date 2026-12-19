import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each photo with its label, not its picture", async () => {
  const group = page.getByRole("group", { name: "Photos to share" });
  await expect
    .element(group.getByRole("checkbox", { name: "Mountains" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Forest" }))
    .not.toBeChecked();
  await group.getByText("Forest").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Forest" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Mountains" }))
    .toBeChecked();
});
