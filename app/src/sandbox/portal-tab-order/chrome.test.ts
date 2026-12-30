import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("restores tab stops before choosing a control on reentry from either side", async () => {
  const before = page.getByRole("button", { name: "Before portal" });
  const after = page.getByRole("button", { name: "After portal" });
  const first = page.getByRole("button", { name: "First control" });
  const last = page.getByRole("button", { name: "Last control" });

  await first.click();
  await userEvent.tab({ shift: true });
  await expect.element(before).toHaveFocus();
  await flushFrames();
  await expect.element(first).toHaveAttribute("tabindex", "-1");

  await userEvent.tab();
  await expect.element(first).toHaveFocus();
  await userEvent.tab();
  await expect.element(last).toHaveFocus();
  await userEvent.tab();
  await expect.element(after).toHaveFocus();
  await flushFrames();
  await expect.element(last).toHaveAttribute("tabindex", "-1");

  await userEvent.tab({ shift: true });
  await expect.element(last).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(first).toHaveFocus();
});

test("removes the portal, anchor and traps on unmount", async () => {
  const before = page.getByRole("button", { name: "Before portal" });
  const after = page.getByRole("button", { name: "After portal" });
  const first = page.getByRole("button", { name: "First control" });
  await first.click();
  const anchor = before.element().nextElementSibling;
  expect(anchor?.querySelector("[aria-owns='portal/panel']")).toBeTruthy();

  await page.getByRole("button", { name: "Remove portal" }).click();
  await flushFrames();
  await expect.element(first).not.toBeInTheDocument();
  expect(anchor?.isConnected).toBe(false);
  expect(document.getElementById("portal/panel")).toBeNull();
  expect(document.querySelector("[data-focus-trap='panel']")).toBeNull();
  await before.click();
  await userEvent.tab();
  await expect.element(after).toHaveFocus();
});
