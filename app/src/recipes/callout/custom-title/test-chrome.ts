import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("says the type word before a custom title and in a hidden title", async ({
    q,
  }) => {
    const tip = q.note().first();
    const note = q.note().last();
    await test.expect(query(tip).text("Match the card radius")).toBeVisible();
    await test.expect(tip).toHaveText(/^Tip: Match the card radius/);
    await test.expect(note).toHaveText(/^NoteChanges to the team name/);
    // The hidden title stays in the accessibility tree in a box of one pixel,
    // which Playwright counts as visible.
    const title = await query(note).text("Note").boundingBox();
    test.expect(title?.height).toBeLessThanOrEqual(1);
  });
});
