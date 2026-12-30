import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { redo, undo } from "#app/test-utils/browser.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

function tags() {
  return page
    .getByRole("option")
    .elements()
    .map((option) => option.textContent);
}

test("focuses the input when clicking on the control", async () => {
  // The tag list has a display: contents style and generates no box, so the
  // control is the element that receives clicks on the field's padding.
  await page
    .getByRole("group", { name: "Tags" })
    .click({ position: { x: 4, y: 4 } });
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
});

testClipboard(
  "paste tag without delimiters from tag list",
  async ({ clipboard }) => {
    await clipboard.writeText("abc");
    await userEvent.tab();
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.paste();
    await expect
      .element(page.getByRole("textbox", { name: "Tags" }))
      .toHaveFocus();
    await expect
      .element(page.getByRole("textbox", { name: "Tags" }))
      .toHaveValue("abc");
    await expect
      .element(page.getByRole("option", { name: "abc" }))
      .not.toBeInTheDocument();
  },
);

// https://github.com/ariakit/ariakit/issues/8904
testClipboard(
  "pastes space-separated tags as one undoable edit",
  async ({ clipboard }) => {
    await clipboard.writeText("abc def ghi");
    await userEvent.tab();
    await userEvent.paste();
    await expect
      .element(page.getByRole("textbox", { name: "Tags" }))
      .toHaveValue("");
    await expect
      .element(page.getByRole("textbox", { name: "Tags" }))
      .toHaveFocus();
    const pasted = ["JavaScript", "React", "abc", "def", "ghi"];
    await expect.poll(tags).toEqual(pasted);
    await undo();
    await expect.poll(tags).toEqual(["JavaScript", "React"]);
    await redo();
    await expect.poll(tags).toEqual(pasted);
  },
);

testClipboard("paste tags with comma and space", async ({ clipboard }) => {
  await clipboard.writeText("abc def, ghi");
  await userEvent.tab();
  await userEvent.paste();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveValue("");
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await expect.poll(tags).toEqual(["JavaScript", "React", "abc def", "ghi"]);
});

testClipboard(
  "paste tags with semicolon, comma and space",
  async ({ clipboard }) => {
    await clipboard.writeText("abc def, ghi; jkl");
    await userEvent.tab();
    await userEvent.paste();
    await expect
      .element(page.getByRole("textbox", { name: "Tags" }))
      .toHaveValue("");
    await expect
      .element(page.getByRole("textbox", { name: "Tags" }))
      .toHaveFocus();
    await expect
      .poll(tags)
      .toEqual(["JavaScript", "React", "abc def, ghi", "jkl"]);
  },
);

testClipboard(
  "paste tags with semicolon, comma and space from tag list",
  async ({ clipboard }) => {
    await clipboard.writeText("abc def, ghi; jkl");
    await userEvent.tab();
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("{ArrowLeft}");
    await expect
      .element(page.getByRole("option", { name: "JavaScript" }))
      .toHaveFocus();
    await userEvent.paste();
    await expect
      .element(page.getByRole("textbox", { name: "Tags" }))
      .toHaveValue("");
    await expect
      .element(page.getByRole("textbox", { name: "Tags" }))
      .toHaveFocus();
    await expect
      .poll(tags)
      .toEqual(["JavaScript", "React", "abc def, ghi", "jkl"]);
  },
);

testClipboard("paste tags with a final newline", async ({ clipboard }) => {
  await clipboard.writeText("abc, def\n");
  await userEvent.tab();
  await userEvent.paste();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveValue("");
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await expect.poll(tags).toEqual(["JavaScript", "React", "abc", "def"]);
});
