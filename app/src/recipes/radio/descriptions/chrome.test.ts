import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each option with its label and describes it with its description", async () => {
  const group = page.getByRole("radiogroup", { name: "Who can see it?" });
  const radio = group.getByRole("radio", { name: "People with the link" });
  await expect.element(radio).toBeChecked();
  await expect
    .element(radio)
    .toHaveAccessibleDescription("They can open it without an account");
  await expect
    .element(group.getByRole("radio", { name: "Only me" }))
    .toHaveAccessibleDescription("Nobody else can find the album");
});
