import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("reads the badge after the plan name and the price as a description", async () => {
  const group = page.getByRole("radiogroup", { name: "Plan" });
  const pro = group.getByRole("radio", { name: "Pro Popular" });
  await expect.element(pro).toBeChecked();
  await expect
    .element(pro)
    .toHaveAccessibleDescription("$12 per month. For growing teams.");
  await group.getByText("Team").click();
  await expect
    .element(group.getByRole("radio", { name: "Team" }))
    .toBeChecked();
});
