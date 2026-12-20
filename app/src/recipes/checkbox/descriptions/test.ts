import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each setting with its label and describes it with its description", async () => {
  const group = page.getByRole("group", { name: "Privacy" });
  const usage = group.getByRole("checkbox", { name: "Share usage data" });
  await expect.element(usage).toBeChecked();
  await expect
    .element(usage)
    .toHaveAccessibleDescription(
      "Anonymous crash reports and usage statistics",
    );
  const search = group.getByRole("checkbox", {
    name: "Show my profile in search",
  });
  await expect.element(search).not.toBeChecked();
  await expect
    .element(search)
    .toHaveAccessibleDescription(
      "People outside your team can find you by name",
    );
});
