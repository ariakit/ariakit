import type { query } from "@ariakit/test/playwright";
import { expect } from "@playwright/test";
import { countAnimations } from "#app/test-utils/ariakit-ui.ts";
import { withFramework } from "#app/test-utils/preview.ts";

type Query = ReturnType<typeof query>;

function getDialog(q: Query) {
  return q.dialog("Settings");
}

withFramework(import.meta.dirname, async ({ test, query }) => {
  test("open the settings dialog", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      async ({ q }) => {
        await q.button("Open settings").click();
        // The dialog scales in, so the open ends with its animations.
        await expect.poll(() => countAnimations(getDialog(q))).toBe(0);
      },
      {
        verify: ({ q }) => expect(getDialog(q)).toBeVisible(),
      },
    );
  });

  test("close the settings dialog", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      async ({ q }) => {
        await query(getDialog(q)).button("Dismiss popup").click();
        // The close ends when the dialog leaves the page, after its exit
        // transitions. A closed dialog stays in the DOM, hidden.
        await expect(getDialog(q)).toBeHidden();
      },
      {
        setup: async ({ q }) => {
          await q.button("Open settings").click();
          await expect.poll(() => countAnimations(getDialog(q))).toBe(0);
        },
        verify: ({ q }) => expect(q.button("Open settings")).toBeFocused(),
      },
    );
  });
});
