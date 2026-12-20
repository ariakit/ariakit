import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/pull/7993#discussion_r4317548122
test("submits the loaded values without changes", async () => {
  const save = page.getByRole("button", { name: "Save changes" });
  await expect.element(save).toBeEnabled();
  await save.click();
  // Native validation would move focus to the first invalid field.
  await expect.element(save).toHaveFocus();
});

// The simulated request takes 1.5 seconds.
const timeout = 3000;

test("enables the form after the account loads", async () => {
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Loading account");
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Save changes" }))
    .toBeDisabled();
  // The placeholders stay for at least 200 ms after the data arrives.
  await expect
    .element(page.getByRole("textbox", { name: "Name" }), { timeout })
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Account loaded");
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveValue("Ana Souza");
  await expect
    .element(
      page.getByRole("checkbox", { name: "Email me about product updates" }),
    )
    .toBeChecked();
  await expect
    .element(page.getByRole("button", { name: "Save changes" }))
    .toBeEnabled();
});
