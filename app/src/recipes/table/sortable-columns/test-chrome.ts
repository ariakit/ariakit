import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("sorts the rows by the column that people choose", async ({ q }) => {
    const table = query(q.table("Payments"));
    const firstRow = table.row().nth(1);
    await test
      .expect(table.columnheader("Date"))
      .toHaveAttribute("aria-sort", "descending");
    // The status message announces only the sorts that people make.
    await test.expect(q.status()).toBeEmpty();

    // Amounts start with the largest value.
    await table.button("Amount").click();
    await test
      .expect(table.columnheader("Amount"))
      .toHaveAttribute("aria-sort", "descending");
    await test
      .expect(table.columnheader("Date"))
      .toHaveAttribute("aria-sort", "none");
    await test.expect(q.status()).toHaveText("Sorted by Amount, descending");
    await test.expect(firstRow).toContainText("$487.14");

    await table.button("Amount").click();
    await test
      .expect(table.columnheader("Amount"))
      .toHaveAttribute("aria-sort", "ascending");
    await test.expect(firstRow).toContainText("$12.00");

    // Text starts with A.
    await table.button("Customer").click();
    await test
      .expect(table.columnheader("Customer"))
      .toHaveAttribute("aria-sort", "ascending");
    await test.expect(firstRow).toContainText("amara@example.com");
  });

  test("shows the rows one page at a time", async ({ q }) => {
    const table = query(q.table("Payments"));
    await test.expect(q.text("1–8 of 21 results")).toBeVisible();
    // Screen readers read the whole range, not only the numbers that change.
    await test
      .expect(q.text("1–8 of 21 results"))
      .toHaveAttribute("aria-atomic", "true");
    await test
      .expect(q.button("Previous"))
      .toHaveAttribute("aria-disabled", "true");

    await q.button("Next").click();
    await test.expect(q.text("9–16 of 21 results")).toBeVisible();
    await q.button("Next").click();
    await test.expect(q.text("17–21 of 21 results")).toBeVisible();
    // The head row and the last 5 rows.
    await test.expect(table.row()).toHaveCount(6);
    await test
      .expect(q.button("Next"))
      .toHaveAttribute("aria-disabled", "true");

    // A new sort starts again from the first page.
    await table.button("Amount").click();
    await test.expect(q.text("1–8 of 21 results")).toBeVisible();
  });
});
