import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const input = page.getByRole("combobox", { name: "How can we help?" });

test("opens an article and marks the text that matches", async () => {
  await input.click();
  await userEvent.keyboard("pass");
  const link = page.getByRole("option", { name: /Reset your password/ });
  await expect.element(link).toHaveAttribute("href", "#reset-password");
  expect(link.element().querySelector("[data-user-value]")?.textContent).toBe(
    "pass",
  );
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("heading", { name: "Reset your password" }))
    .toBeVisible();
  await expect.element(input).toHaveValue("");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});

test("tells when no article matches", async () => {
  await input.click();
  await userEvent.keyboard("teleport");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("No articles about “teleport”");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
});
