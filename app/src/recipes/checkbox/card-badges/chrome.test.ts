import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("reads the badge after the add-on name and the price last", async () => {
  const group = page.getByRole("group", { name: "Add-ons" });
  const setup = group.getByRole("checkbox", { name: "Home setup New $29" });
  await expect.element(setup).not.toBeChecked();
  await expect
    .element(setup)
    .toHaveAccessibleDescription(
      "A technician sets up the device and moves your data",
    );
  await group.getByText("Home setup").click();
  await expect.element(setup).toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Gift wrap $5" }))
    .not.toBeChecked();
});
