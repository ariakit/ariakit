import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/pull/6795#discussion_r3623740406
  test("preserves the input label metadata after hydration", async ({ q }) => {
    await q.combobox("Favorite fruits").click();
    await q.option("Apple").click();

    const labels = await q.combobox("Favorite fruits").evaluate((element) => {
      const input = element as HTMLInputElement;
      return Array.from(input.labels ?? [], (label) =>
        label.textContent?.trim(),
      );
    });

    test.expect(labels).toEqual(["Favorite fruits"]);
  });
});
