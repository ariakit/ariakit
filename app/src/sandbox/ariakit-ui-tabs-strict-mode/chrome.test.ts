import { expect, test } from "vitest";
import { page } from "vitest/browser";

// StrictMode runs the effects of a tab again as it mounts, and this tab is
// selected as it mounts.
test("brings a new tab into view in StrictMode", async () => {
  await page.viewport(900, 500);
  const newTab = page.getByRole("button", { name: "New tab" });
  for (let count = 1; count <= 4; count++) {
    await newTab.click();
  }
  const tab = page.getByRole("tab", { name: "Tab 7" });
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  // The strip clips the tabs that are out of its view.
  await expect.element(tab).toBeInViewport({ ratio: 1 });
});
