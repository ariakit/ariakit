import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("the button still controls the named menu after it leaves a portal", async () => {
  const panel = page.getByRole("region", { name: "Folders" });
  const button = panel.getByRole("button", { name: "Inbox" });
  const menu = page.getByRole("menu", { name: "Inbox" });
  const local = panel.getByRole("menu", { name: "Inbox" });
  await button.click();
  await expect.element(menu).toBeVisible();
  await expect.element(local).not.toBeInTheDocument();
  await expect
    .element(button)
    .toHaveAttribute("aria-controls", menu.element().id);

  await panel.getByRole("checkbox", { name: "Keep menu in panel" }).click();
  await expect.element(local).toBeVisible();
  await expect
    .element(button)
    .toHaveAttribute("aria-controls", local.element().id);
  await button.click();
  await expect.element(menu).not.toBeInTheDocument();
});

test("each folder keeps its own open state when the provider switches", async () => {
  const archive = page.getByRole("checkbox", { name: "Use archive" });
  const menu = page.getByRole("menu", { name: "Archive" });
  await archive.click();
  await expect.element(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: "Open folder" }).click();
  await expect.element(menu).not.toBeInTheDocument();
  await archive.click();
  await page.getByRole("button", { name: "Inbox" }).click();
  await expect.element(page.getByRole("menu", { name: "Inbox" })).toBeVisible();
  await archive.click();
  await expect.element(menu).not.toBeInTheDocument();
  await archive.click();
  await expect.element(page.getByRole("menu", { name: "Inbox" })).toBeVisible();
});

test("ArrowUp skips a disabled last item in a newly mounted menu", async () => {
  const button = page.getByRole("button", { name: "Inbox" });
  const item = page.getByRole("menuitem", {
    name: "New folder",
    includeHidden: true,
  });
  await expect.element(button).toHaveAttribute("aria-haspopup", "menu");
  await expect.element(item).not.toBeInTheDocument();
  await page.getByRole("checkbox", { name: "Keep menu in panel" }).click();
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect
    .element(page.getByRole("menuitem", { name: "Open folder" }))
    .toHaveFocus();
  await userEvent.keyboard("n");
  await expect.element(item).toHaveFocus();
  await item.click();
  await expect.element(item).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});
