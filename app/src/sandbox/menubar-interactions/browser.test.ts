import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("re-open submenu and shift-tab back to the parent menu", async () => {
  const shareItem = page.getByRole("menuitem", { name: "Share" });
  const shareMenu = page.getByRole("menu", { name: "Share" });
  const emailLinkItem = page.getByRole("menuitem", { name: "Email Link" });

  await page.getByRole("menuitem", { name: "File" }).click();
  await shareItem.hover();
  await page.getByRole("menuitem", { name: "Notes" }).hover();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(shareMenu).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(emailLinkItem).toHaveAttribute("data-active-item");
  await userEvent.tab({ shift: true });
  await expect.element(page.getByRole("menu", { name: "File" })).toBeVisible();
  await expect.element(shareMenu).toBeVisible();
  await expect.element(shareItem).toHaveAttribute("data-active-item");
  await expect.element(emailLinkItem).not.toHaveAttribute("data-active-item");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(shareMenu).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menuitem", { name: "Print" }))
    .toHaveAttribute("data-active-item");
});
