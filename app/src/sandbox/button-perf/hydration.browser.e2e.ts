import { withFramework } from "#app/test-utils/preview.ts";
import { markServerNodes } from "#app/test-utils/server-nodes.ts";

markServerNodes("#select-all");

withFramework(import.meta.dirname, async ({ test }) => {
  test("hydrates the server-rendered select-all checkbox", async ({ page }) => {
    const checkbox = page.getByRole("checkbox", { name: "Select all files" });
    await test.expect(checkbox).toHaveJSProperty("serverRendered", true);
    await checkbox.click();
    await test.expect(page.getByRole("status")).toHaveText("300");
    await test
      .expect(page.getByRole("checkbox", { name: "File 300" }))
      .toBeChecked();
  });
});
