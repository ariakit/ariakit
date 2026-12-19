import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each rating with its word and starts without one", async () => {
  const group = page.getByRole("radiogroup", {
    name: "How was the support you got?",
  });
  for (const name of ["Terrible", "Bad", "Okay", "Good", "Great"]) {
    await expect.element(group.getByRole("radio", { name })).not.toBeChecked();
  }
  await group.getByText("Good").click();
  await expect
    .element(group.getByRole("radio", { name: "Good" }))
    .toBeChecked();
});
