import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("shows the bar while files are checked", async () => {
  expect(q.toolbar("Selected files")).toHaveTextContent("2 selected");
  await click(q.checkbox("Budget 2027.xlsx"));
  expect(q.toolbar("Selected files")).toHaveTextContent("3 selected");
  await click(q.checkbox("Budget 2027.xlsx"));
  await click(q.checkbox("Launch plan.pdf"));
  await click(q.checkbox("Team photo.jpg"));
  expect(q.toolbar.maybe("Selected files")).not.toBeInTheDocument();
});

test("archives the checked files and moves the focus to the list", async () => {
  await click(q.button("Archive"));
  expect(q.checkbox.maybe("Launch plan.pdf")).not.toBeInTheDocument();
  expect(q.checkbox.maybe("Team photo.jpg")).not.toBeInTheDocument();
  expect(q.status()).toHaveTextContent("2 files archived.");
  expect(q.toolbar.maybe("Selected files")).not.toBeInTheDocument();
  await expect.poll(() => q.checkbox("Budget 2027.xlsx")).toHaveFocus();
});

test("clears the selection and moves the focus to the list", async () => {
  await click(q.button("Clear selection"));
  expect(q.checkbox("Launch plan.pdf")).not.toBeChecked();
  expect(q.toolbar.maybe("Selected files")).not.toBeInTheDocument();
  await expect.poll(() => q.checkbox("Budget 2027.xlsx")).toHaveFocus();
});

test("moves the focus to the restore button when no file is left", async () => {
  for (const checkbox of q.checkbox.all()) {
    if (checkbox.matches(":checked")) continue;
    await click(checkbox);
  }
  await click(q.button("Delete"));
  expect(q.status()).toHaveTextContent("8 files deleted.");
  await expect.poll(() => q.button("Restore files")).toHaveFocus();
  await click(q.button("Restore files"));
  expect(q.checkbox.all()).toHaveLength(8);
});
