import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

async function selectText(text: string) {
  const paragraph = page.getByText(/^Lorem ipsum/).element();
  const node = paragraph.firstChild;
  if (!(node instanceof Text)) throw new Error("Missing paragraph text.");
  const start = node.data.indexOf(text);
  expect(start).toBeGreaterThanOrEqual(0);

  // Drag across the text, including a possible line break. The popover opens on
  // mouseup and measures the browser's selection to position itself.
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, start + text.length);
  const rects = Array.from(range.getClientRects());
  const first = rects[0];
  const last = rects.at(-1);
  if (!first || !last) throw new Error("Missing text bounds.");
  await userEvent.pointer([
    {
      coords: { x: first.left, y: first.top + first.height / 2 },
      keys: "[MouseLeft>]",
    },
    { coords: { x: last.right, y: last.top + last.height / 2 } },
    "[/MouseLeft]",
  ]);
  expect(document.getSelection()?.toString()).toBe(text);
}

test("shows and hides on text selection", async () => {
  const dialog = page.getByRole("dialog");

  await expect.element(dialog).not.toBeInTheDocument();
  await selectText("dolor, sit");
  await expect.element(dialog).toBeVisible();
  await page.getByText(/^Lorem ipsum/).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

test("tabs backward into the selection popover", async () => {
  await selectText("amet");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.tab({ shift: true });
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Share" }))
    .toHaveFocus();
});

test("keeps the popover open when its button is clicked", async () => {
  const button = page.getByRole("button", { name: "Bookmark" });

  await selectText("maxime.");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await button.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(button).toHaveFocus();
});
