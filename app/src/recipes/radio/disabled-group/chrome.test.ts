import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("disables the group after the vote and keeps focus on the button", async () => {
  const group = page.getByRole("radiogroup", {
    name: "What should we build next?",
  });
  const vote = page.getByRole("button", { name: "Vote" });
  await expect.element(vote).toHaveAttribute("aria-disabled", "true");
  await group.getByRole("radio", { name: "Mobile app" }).click();
  await expect.element(vote).not.toHaveAttribute("aria-disabled");
  await vote.click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Thanks. You voted for Mobile app.");
  await expect
    .element(group.getByRole("radio", { name: "Mobile app" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("radio", { name: "Mobile app" }))
    .toBeDisabled();
  await expect
    .element(group.getByRole("radio", { name: "Dark mode for reports" }))
    .toBeDisabled();
  await expect.element(vote).toHaveAttribute("aria-disabled", "true");
  await expect.element(vote).toHaveFocus();
});
