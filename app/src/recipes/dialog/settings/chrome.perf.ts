import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { countAnimations } from "#app/test-utils/ariakit-ui.ts";
import { withFramework } from "#app/test-utils/preview.ts";

function getDialog(page: Page) {
  return page.getByRole("dialog", { name: "Settings" });
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("open the settings dialog", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      async (page) => {
        await page.getByRole("button", { name: "Open settings" }).click();
        // The dialog scales in, so the open ends with its animations.
        await expect.poll(() => countAnimations(getDialog(page))).toBe(0);
      },
      {
        verify: (page) => expect(getDialog(page)).toBeVisible(),
      },
    );
  });

  test("close the settings dialog", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      async (page) => {
        await getDialog(page)
          .getByRole("button", { name: "Dismiss popup" })
          .click();
        // The close ends when the dialog leaves the page, after its exit
        // transitions. A closed dialog stays in the DOM, hidden.
        await expect(getDialog(page)).toBeHidden();
      },
      {
        setup: async (page) => {
          await page.getByRole("button", { name: "Open settings" }).click();
          await expect.poll(() => countAnimations(getDialog(page))).toBe(0);
        },
        verify: (page) =>
          expect(
            page.getByRole("button", { name: "Open settings" }),
          ).toBeFocused(),
      },
    );
  });
});
