import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("runs an action from the buttons in the callout", async () => {
  const note = page.getByRole("note");
  await expect
    .element(note.getByRole("button", { name: "Add payment method" }))
    .toBeVisible();
  await note.getByRole("button", { name: "Remind me tomorrow" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("We'll remind you tomorrow.");
});
