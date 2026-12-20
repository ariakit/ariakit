import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the scroll position of each file", async () => {
  // A narrow viewport makes the long lines of toggle.tsx overflow.
  await page.viewport(320, 600);
  const panel = page.getByRole("tabpanel", { name: "toggle.tsx" });
  // The scroll area of the file in the panel.
  const code = page.getByRole("region", { name: "toggle.tsx" });
  code.element().scrollTo({ left: 80 });
  await expect.poll(() => code.element().scrollLeft).toBe(80);
  await page.getByRole("tab", { name: "use-toggle.ts" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "use-toggle.ts" }))
    .toBeVisible();
  // https://github.com/ariakit/ariakit/issues/8470
  // The toggle.tsx panel stays in the layout until its leave transition ends.
  // Then the block gets shorter, and the preview centers it again, so the tabs
  // move. A click before that could press a tab and release it outside.
  await expect.element(panel).not.toBeInTheDocument();
  await page.getByRole("tab", { name: "toggle.tsx" }).click();
  await expect.element(panel).toBeVisible();
  await expect.poll(() => code.element().scrollLeft).toBe(80);
});
