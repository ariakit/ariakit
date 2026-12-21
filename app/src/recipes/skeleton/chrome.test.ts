import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("skips the filled button until the profile loads", async () => {
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Loading profile");
  // https://github.com/ariakit/ariakit/pull/7993#discussion_r4317370417
  await expect
    .element(page.getByRole("button", { name: "Follow" }))
    .not.toBeInTheDocument();
  // The filled button is the only control in the example.
  await userEvent.tab();
  await expect.element(page.getByCss(":focus")).toHaveLength(0);
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Profile loaded");
  await expect
    .element(page.getByRole("heading", { name: "Maya Chen" }))
    .toBeVisible();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Follow" }))
    .toHaveFocus();
});
