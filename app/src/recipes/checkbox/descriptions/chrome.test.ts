import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each option with its label and describes it with its description", async () => {
  const group = page.getByRole("group", { name: "Guests" });
  const approve = group.getByRole("checkbox", { name: "Approve each guest" });
  await expect.element(approve).toBeChecked();
  await expect
    .element(approve)
    .toHaveAccessibleDescription(
      "People wait for your yes before they get a ticket",
    );
  const list = group.getByRole("checkbox", { name: "Show the guest list" });
  await expect.element(list).not.toBeChecked();
  await expect
    .element(list)
    .toHaveAccessibleDescription("Guests can see who else is coming");
});
