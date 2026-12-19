import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8903
  test("confirming a removal after a reset keeps the array unchanged", async ({
    q,
  }) => {
    await q.button("Add C").click();
    await q.button("Remove C").click();
    await q.button("Reset form").click();
    await test.expect(q.text(/^Tags:/)).toHaveText('Tags: ["A","B"]');

    await q.button("Confirm removal").click();
    // The button unmounts in the same commit that shows the removal result.
    await test.expect(q.button("Confirm removal")).toHaveCount(0);
    await test.expect(q.text(/^Tags:/)).toHaveText('Tags: ["A","B"]');
  });
});
