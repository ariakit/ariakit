import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// The text of a callout includes its visually hidden text, which screen readers
// read, so the type word must be in it exactly once.
function countWord(note: Locator, word: string) {
  const text = note.element().textContent ?? "";
  return text.split(word).length - 1;
}

test("renders each type as a note with its type word as the title", async () => {
  const notes = page.getByRole("article", { name: "Types" }).getByRole("note");
  const words = ["Note", "Tip", "Important", "Warning", "Caution"];
  await expect.element(notes).toHaveLength(words.length);
  for (const [index, word] of words.entries()) {
    const note = notes.nth(index);
    await expect.element(note.getByText(word)).toBeVisible();
    expect(countWord(note, word)).toBe(1);
  }
});

test("says the type word once before a custom title", async () => {
  const note = page
    .getByRole("article", { name: "Custom title" })
    .getByRole("note");
  await expect
    .element(note)
    .toMatchTextContent(/^Warning: Preview links are public/);
  expect(countWord(note, "Warning")).toBe(1);
});

test("renders a custom title as a heading", async () => {
  const box = page.getByRole("article", { name: "Heading title" });
  await expect
    .element(box.getByRole("heading", { name: "Delete the workspace" }))
    .toBeVisible();
  await expect
    .element(box.getByRole("note"))
    .toMatchTextContent(/^Caution: Delete the workspace/);
  expect(countWord(box.getByRole("note"), "Caution")).toBe(1);
});

test("renders the default title as a heading", async () => {
  const box = page.getByRole("article", { name: "Default heading title" });
  await expect.element(box.getByRole("heading", { name: "Tip" })).toBeVisible();
  expect(countWord(box.getByRole("note"), "Tip")).toBe(1);
});

test("keeps the type word of a hidden title", async () => {
  const box = page.getByRole("article", { name: "Hidden title" });
  await expect.element(box.getByRole("note")).toMatchTextContent(/^Note/);
  // The title stays in the accessibility tree in a box of one pixel.
  const title = box.getByText("Note").element().getBoundingClientRect();
  expect(title.width).toBeLessThanOrEqual(1);
  expect(title.height).toBeLessThanOrEqual(1);
  expect(countWord(box.getByRole("note"), "Note")).toBe(1);
});

test("keeps the default title next to a wrapped title", async () => {
  const box = page.getByRole("article", { name: "Wrapped title" });
  await expect
    .element(
      box.getByRole("heading", { name: "Billing moves to the new plan" }),
    )
    .toBeVisible();
  await expect.element(box.getByText("Important")).toBeVisible();
  expect(countWord(box.getByRole("note"), "Important")).toBe(1);
});

test("hides the icons from assistive technology", async () => {
  const icons = page.getByRole("note").getByCss("svg");
  await expect.element(icons.first()).toBeVisible();
  for (const icon of icons.elements()) {
    expect(icon.closest("[aria-hidden='true']")).not.toBeNull();
  }
});

test("takes the role that a caller passes", async () => {
  const box = page.getByRole("article", { name: "Role" });
  await expect
    .element(box.getByRole("complementary", { name: "Release notes" }))
    .toMatchTextContent(/^NoteVersion 2 adds dark mode\.$/);
  await expect.element(box.getByRole("note")).toHaveLength(0);
});

test("renders a neutral callout without a type word", () => {
  const [withIcon, textOnly] = page
    .getByRole("article", { name: "No type" })
    .getByRole("note")
    .elements();
  expect(withIcon).toMatchTextContent(/^What's new/);
  expect(withIcon?.querySelector("svg")).not.toBeNull();
  expect(textOnly).toMatchTextContent(/^A neutral callout with text only\.$/);
  expect(textOnly?.querySelector("svg")).toBeNull();
});

test("replaces or hides the icon of the type", () => {
  const [custom, hidden] = page
    .getByRole("article", { name: "Icon" })
    .getByRole("note")
    .elements();
  expect(custom?.querySelector("svg")).not.toBeNull();
  expect(custom).toMatchTextContent(/^Note/);
  expect(hidden?.querySelector("svg")).toBeNull();
  expect(hidden).toMatchTextContent(/^Note/);
});
