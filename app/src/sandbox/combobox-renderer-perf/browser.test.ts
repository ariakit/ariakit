import { describe, expect, test } from "vitest";
import type { Locator } from "vitest/browser";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

async function expectActiveInView(option: Locator) {
  await expect.element(option).toHaveAttribute("data-active-item");
  // An estimated offset can show the active item before measurements move it
  // again. Cross the scroll-task frame and the following measurement frame.
  await flushFrames();
  await expect.element(option).toBeInViewport({ ratio: 0.99 });
}

// The moves stay at the start of the list, where a smaller count takes the same
// path, so only the largest count runs.
const count = 10000;
for (const mode of ["fixed", "measured", "grouped"]) {
  describe(`${count} items, ${mode}`, () => {
    test("select a different item and reopen", async () => {
      await page
        .getByRole("combobox", { name: "Item count" })
        .selectOptions(String(count));
      await page.getByRole("combobox", { name: "Layout" }).selectOptions(mode);
      await expect
        .element(page.getByRole("combobox", { name: "Choice" }))
        .toHaveTextContent("Item 1");
      await page.getByRole("combobox", { name: "Choice" }).click();
      await expect
        .element(page.getByRole("listbox", { name: "Choices" }))
        .toBeVisible();
      await expectActiveInView(page.getByRole("option", { name: "Item 1" }));

      await userEvent.keyboard("{ArrowDown}");
      const option = page.getByRole("option", { name: "Item 2" });
      await expectActiveInView(option);
      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByRole("combobox", { name: "Choice" }))
        .toHaveTextContent("Item 2");
      await expect
        .element(page.getByRole("listbox", { name: "Choices" }))
        .toHaveLength(0);
      await page.getByRole("combobox", { name: "Choice" }).click();
      await expectActiveInView(option);
    });
  });
}
