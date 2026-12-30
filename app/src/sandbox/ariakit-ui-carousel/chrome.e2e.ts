import {
  examples,
  flushFrames,
  withFramework,
} from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // Chrome lays the page out in a 1px viewport and back to capture more than
  // the viewport shows, often between two frames. The narrow layout clamps the
  // scroll position, and Chrome doesn't snap it back.
  test(
    "keeps the starting slide through a full-page screenshot",
    examples("Selected slide", "Default slide"),
    async ({ page }) => {
      // Chrome resizes the page only when it doesn't fit in the viewport.
      await page.setViewportSize({ width: 1280, height: 200 });
      const selected = page.getByRole("article", { name: "Selected slide" });
      const start = page.getByRole("article", { name: "Default slide" });
      const expectBilling = async () => {
        for (const box of [selected, start]) {
          await test
            .expect(box.getByRole("tab", { name: "Slide 4" }))
            .toHaveAttribute("aria-selected", "true");
          const slide = box.getByRole("group", { name: "4 of 7" });
          const distance = await slide.evaluate((node) => {
            const left = node.parentElement?.getBoundingClientRect().left;
            return Math.abs(node.getBoundingClientRect().left - (left ?? 0));
          });
          test.expect(distance).toBeLessThan(1);
        }
        await test
          .expect(selected.getByText("Selected project: Billing"))
          .toBeVisible();
      };
      await expectBilling();
      await page.screenshot({ fullPage: true });
      // The carousel could report another slide on the frames after the
      // capture, and no state shows that it won't.
      await flushFrames(page, 4);
      await expectBilling();
    },
  );
});
