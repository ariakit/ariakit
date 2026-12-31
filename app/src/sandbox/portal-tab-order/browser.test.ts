import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("restores tab stops before choosing a control on reentry from either side", async () => {
  const before = page.getByRole("button", { name: "Before portal" });
  const after = page.getByRole("button", { name: "After portal" });
  const first = page.getByRole("button", { name: "First control" });
  const last = page.getByRole("button", { name: "Last control" });

  await userEvent.tab();
  await expect.element(before).toHaveFocus();
  await userEvent.tab();
  await expect.element(first).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(before).toHaveFocus();
  await expect.element(first).toHaveAttribute("tabindex", "-1");

  await userEvent.tab();
  await expect.element(first).toHaveFocus();
  await userEvent.tab();
  await expect.element(last).toHaveFocus();
  await userEvent.tab();
  await expect.element(after).toHaveFocus();
  await expect.element(last).toHaveAttribute("tabindex", "-1");

  await userEvent.tab({ shift: true });
  await expect.element(last).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(first).toHaveFocus();
});

test("moves directly to the next button after removing the portal", async () => {
  const before = page.getByRole("button", { name: "Before portal" });
  const after = page.getByRole("button", { name: "After portal" });
  const first = page.getByRole("button", { name: "First control" });
  await first.click();
  const anchor = before.element().nextElementSibling;
  const owner = page.getByCss('[aria-owns="portal/panel"]');
  const portal = page.getByCss('[id="portal/panel"]');
  const traps = page.getByCss('[data-focus-trap="panel"]');
  expect(anchor).toContainElement(owner.element());
  expect(portal.element()).toContainElement(first.element());
  await expect.element(traps).toHaveLength(4);

  await page.getByRole("button", { name: "Remove portal" }).click();
  await expect.element(first).not.toBeInTheDocument();
  expect(anchor).not.toBeInTheDocument();
  await expect.element(owner).not.toBeInTheDocument();
  await expect.element(portal).not.toBeInTheDocument();
  await expect.element(traps).toHaveLength(0);
  await before.click();
  await userEvent.tab();
  await expect.element(after).toHaveFocus();
});
