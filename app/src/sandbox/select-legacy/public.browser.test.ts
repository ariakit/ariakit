import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const animatedCases = [
  ["public-select-animated", "Animated favorite fruit"],
  ["public-select-animated-store", "Animated store favorite fruit"],
] as const;

// examples/select-animated/test-browser.ts
// examples/select-animated-store/test-browser.ts
test("preserves animated legacy Select behavior", async () => {
  for (const [caseName, label] of animatedCases) {
    await page.getByRole("button", { name: `Show ${caseName}` }).click();
    const select = page.getByRole("combobox", { name: label });
    select.element().focus();
    window.scrollTo({ top: 100 });
    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("listbox", { name: label }))
      .toBeVisible();
    expect(window.scrollY).toBe(100);
    await userEvent.keyboard("{Escape}");
    await expect.element(select).toHaveFocus();
  }
});
