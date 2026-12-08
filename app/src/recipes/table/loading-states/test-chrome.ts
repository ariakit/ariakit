import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("shows the rows, the loading state, the empty state, and the error state", async ({
    q,
  }) => {
    const table = q.table("API keys");
    await test.expect(table).toHaveAttribute("aria-busy", "false");
    await test.expect(q.rowheader("Production server")).toBeVisible();

    await q.radio("Loading").click();
    await test.expect(table).toHaveAttribute("aria-busy", "true");

    await q.radio("Loaded").click();
    await test.expect(table).toHaveAttribute("aria-busy", "false");
    await test.expect(q.rowheader("Production server")).toBeVisible();

    await q.radio("Empty").click();
    await test.expect(q.text("No API keys yet")).toBeVisible();
    await test.expect(q.button("Create key")).toBeVisible();
    await test.expect(q.rowheader("Production server")).toHaveCount(0);

    await q.radio("Error").click();
    await test.expect(q.alert()).toContainText("Couldn't load the API keys");

    await q.button("Try again").click();
    await test.expect(q.radio("Loading")).toBeChecked();
    await test.expect(table).toHaveAttribute("aria-busy", "true");
    // The button leaves with the error, so focus moves to the heading.
    await test.expect(q.heading("API keys")).toBeFocused();
  });

  test("keeps the columns in place when the keys load", async ({ q }) => {
    const table = query(q.table("API keys"));
    const getColumnBoxes = async () => {
      const boxes = [];
      for (const header of await table.columnheader().all()) {
        const box = await header.boundingBox();
        boxes.push(box && { x: box.x, width: box.width });
      }
      return boxes;
    };
    await test.expect(q.rowheader("Production server")).toBeVisible();
    const loadedBoxes = await getColumnBoxes();

    await q.radio("Loading").click();
    await test.expect(q.table("API keys")).toHaveAttribute("aria-busy", "true");
    test.expect(await getColumnBoxes()).toEqual(loadedBoxes);
  });
});
