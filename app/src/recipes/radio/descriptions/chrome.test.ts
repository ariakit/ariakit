import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each option with its label and describes it with its description", async () => {
  const group = page.getByRole("radiogroup", {
    name: "Who can open this link?",
  });
  const radio = group.getByRole("radio", { name: "Anyone at Acme" });
  await expect.element(radio).toBeChecked();
  await expect
    .element(radio)
    .toHaveAccessibleDescription("People signed in with an Acme account");
  await expect
    .element(group.getByRole("radio", { name: "Anyone with the link" }))
    .toHaveAccessibleDescription("No sign-in needed");
});
