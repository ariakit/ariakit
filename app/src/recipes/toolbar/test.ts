import { click, press, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("toggles the text styles on click", async () => {
  const bold = q.button("Bold");
  const italic = q.button("Italic");
  expect(bold).toHaveAttribute("aria-pressed", "true");
  expect(italic).toHaveAttribute("aria-pressed", "false");
  await click(italic);
  expect(italic).toHaveAttribute("aria-pressed", "true");
  await click(bold);
  expect(bold).toHaveAttribute("aria-pressed", "false");
});

test("moves through every item with the arrow keys", async () => {
  await press.Tab();
  expect(q.button("Undo")).toHaveFocus();
  // The disabled Redo item keeps its place in the arrow key order.
  await press.ArrowRight();
  expect(q.button("Redo")).toHaveFocus();
  await press.ArrowRight();
  expect(q.button("Block type: Paragraph")).toHaveFocus();
  await press.ArrowRight();
  await press.ArrowRight();
  await press.ArrowRight();
  await press.ArrowRight();
  await press.ArrowRight();
  expect(q.radio("Align left")).toHaveFocus();
  await press.ArrowRight();
  expect(q.radio("Align center")).toHaveFocus();
  // The arrow keys move through the radios without checking them.
  expect(q.radio("Align left")).toHaveAttribute("aria-checked", "true");
  expect(q.radio("Align center")).toHaveAttribute("aria-checked", "false");
  await press.Space();
  expect(q.radio("Align center")).toHaveAttribute("aria-checked", "true");
  expect(q.radio("Align left")).toHaveAttribute("aria-checked", "false");
});

test("enters the toolbar on the last focused item with Tab", async () => {
  await press.Tab();
  await press.ArrowRight();
  await press.ArrowRight();
  expect(q.button("Block type: Paragraph")).toHaveFocus();
  await click(q.paragraph(/^Launch notes/));
  expect(document.body).toHaveFocus();
  // The toolbar is one stop in the Tab order, on its last focused item.
  await press.Tab();
  expect(q.button("Block type: Paragraph")).toHaveFocus();
});

test("changes the block type from the menu", async () => {
  await click(q.button("Block type: Paragraph"));
  await click(q.menuitemradio("Heading"));
  expect(q.button("Block type: Heading")).toBeInTheDocument();
});
