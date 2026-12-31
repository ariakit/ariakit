import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("a nested portal stays in the dock and releases its tab stops when management ends", async () => {
  const dock = page.getByRole("group", { name: "Dock" });
  const create = dock.getByRole("button", { name: "New note" });
  const edit = dock.getByRole("button", { name: "Edit note" });
  await edit.click();
  await page.getByRole("button", { name: "Toggle portal" }).click();
  await expect.element(create).toHaveAttribute("tabindex", "-1");
  await page
    .getByRole("checkbox", { name: "Keep notes in the tab order" })
    .click();
  await expect.poll(() => create.element().tabIndex).toBe(0);
  await expect.poll(() => edit.element().tabIndex).toBe(0);
  await expect.element(dock.getByCss("[data-focus-trap]")).toHaveLength(0);
});
