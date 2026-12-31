import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { markServerNodes } from "#app/test-utils/server-nodes.ts";

markServerNodes('[role="menuitem"]');

withFramework(import.meta.dirname, async ({ test }) => {
  test("retains server items while hydrating and opening a second menu", async ({
    page,
  }) => {
    const share = (name: string) =>
      page.getByRole("menu", { name }).getByRole("menuitem", { name: "Share" });
    await expect(share("Traffic")).toHaveJSProperty("serverRendered", true);
    await page.getByRole("button", { name: "Sales" }).press("Enter");
    await expect(share("Sales")).toBeFocused();
    await expect(share("Sales")).toHaveJSProperty("serverRendered", true);
  });
});
