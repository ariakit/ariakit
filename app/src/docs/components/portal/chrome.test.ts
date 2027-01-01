import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const button = page.getByRole("button", { name: /message$/ });
const message = page.getByRole("status");
const link = message.getByRole("link", { name: "About portals" });

test("shows the message outside of the parent of the button", async () => {
  await expect.element(button).toBeVisible();
  await expect.element(link).not.toBeInTheDocument();
  await button.click();
  await expect.element(link).toBeVisible();
  const portalNode = message.element().parentElement;
  expect(portalNode?.parentElement).toBe(document.body);
  expect(portalNode?.contains(button.element())).toBe(false);
  await button.click();
  await expect.element(link).not.toBeInTheDocument();
});

test("the Tab key goes from the button to the link and back", async () => {
  await expect.element(button).toBeVisible();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(link).toBeVisible();
  await expect.element(button).toHaveFocus();
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(button).toHaveFocus();
});
