import { expect, test } from "vitest";
import { page } from "vitest/browser";

for (const name of ["Provider", "Direct"]) {
  test(`${name} tabs follow the active workspace and retain its selection`, async () => {
    const workspace = page.getByRole("region", { name });
    const list = workspace.getByRole("tablist");
    const files = workspace.getByRole("tab", { name: "Files" });
    const activity = workspace.getByRole("tab", { name: "Activity" });
    const panel = workspace.getByRole("tabpanel", { name: "Activity" });
    const work = workspace.getByRole("button", { name: "Work" });
    await expect.element(files).toHaveAttribute("aria-selected", "true");
    await work.click();
    await expect.element(list).toHaveAttribute("aria-orientation", "vertical");
    await expect.element(panel).toHaveTextContent("Recent activity");
    await expect
      .element(activity)
      .toHaveAttribute("aria-controls", panel.element().id);
    await files.click();
    await expect
      .element(workspace.getByRole("tabpanel", { name: "Files" }))
      .toBeVisible();
    await workspace.getByRole("button", { name: "Home" }).click();
    await expect
      .element(list)
      .toHaveAttribute("aria-orientation", "horizontal");
    await activity.click();
    await expect.element(panel).toBeVisible();
    await work.click();
    await expect.element(files).toHaveAttribute("aria-selected", "true");
  });
}
