import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

const getFirstRow = () => q.row.all()[1];

test("sorts the rows by the column that people choose", async () => {
  expect(q.columnheader("Date")).toHaveAttribute("aria-sort", "descending");
  expect(q.text("Sorted by Date, descending")).toBeInTheDocument();

  // Amounts start with the largest value.
  await click(q.button("Amount"));
  expect(q.columnheader("Amount")).toHaveAttribute("aria-sort", "descending");
  expect(q.columnheader("Date")).toHaveAttribute("aria-sort", "none");
  expect(q.text("Sorted by Amount, descending")).toBeInTheDocument();
  expect(getFirstRow()).toHaveTextContent("$487.14");

  await click(q.button("Amount"));
  expect(q.columnheader("Amount")).toHaveAttribute("aria-sort", "ascending");
  expect(getFirstRow()).toHaveTextContent("$12.00");

  // Text starts with A.
  await click(q.button("Customer"));
  expect(q.columnheader("Customer")).toHaveAttribute("aria-sort", "ascending");
  expect(getFirstRow()).toHaveTextContent("amara@example.com");
});

test("shows the rows one page at a time", async () => {
  expect(q.text("1–8 of 21 results")).toBeInTheDocument();
  expect(q.button("Previous")).toHaveAttribute("aria-disabled", "true");

  await click(q.button("Next"));
  expect(q.text("9–16 of 21 results")).toBeInTheDocument();
  await click(q.button("Next"));
  expect(q.text("17–21 of 21 results")).toBeInTheDocument();
  // The head row and the last 5 rows.
  expect(q.row.all()).toHaveLength(6);
  expect(q.button("Next")).toHaveAttribute("aria-disabled", "true");

  // A new sort starts again from the first page.
  await click(q.button("Amount"));
  expect(q.text("1–8 of 21 results")).toBeInTheDocument();
});
