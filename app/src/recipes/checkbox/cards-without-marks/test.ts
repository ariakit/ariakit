import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each amenity with its word, not its icon, and toggles it", async () => {
  const group = page.getByRole("group", { name: "Amenities" });
  await expect
    .element(group.getByRole("checkbox", { name: "Wi-Fi" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Pets allowed" }))
    .not.toBeChecked();
  await group.getByText("Pets allowed").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Pets allowed" }))
    .toBeChecked();
  await group.getByText("Wi-Fi").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Wi-Fi" }))
    .not.toBeChecked();
});
