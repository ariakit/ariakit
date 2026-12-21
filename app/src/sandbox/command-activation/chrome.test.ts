import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("renders an accessible command in the tab order", async () => {
  const command = page.getByText("Default command");
  await expect.element(command).toHaveAttribute("role", "button");
  await expect.element(command).toHaveAttribute("tabindex", "0");
  await userEvent.tab();
  await expect.element(command).toHaveFocus();
});

test("activates the default command with Enter and Space", async () => {
  page.getByText("Default command").element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("status", { name: "Default activations" }))
    .toHaveTextContent("1");
  await userEvent.keyboard("{Space}");
  await expect
    .element(page.getByRole("status", { name: "Default activations" }))
    .toHaveTextContent("2");
});

test("disables only Enter activation", async () => {
  page.getByText("Enter disabled").element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("status", { name: "Enter disabled activations" }))
    .toHaveTextContent("0");
  await userEvent.keyboard("{Space}");
  await expect
    .element(page.getByRole("status", { name: "Enter disabled activations" }))
    .toHaveTextContent("1");
});

test("disables only Space activation", async () => {
  page.getByText("Space disabled").element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("status", { name: "Space disabled activations" }))
    .toHaveTextContent("1");
  await userEvent.keyboard("{Space}");
  await expect
    .element(page.getByRole("status", { name: "Space disabled activations" }))
    .toHaveTextContent("1");
});
