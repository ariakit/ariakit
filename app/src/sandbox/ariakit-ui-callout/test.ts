import { q } from "@ariakit/test";
import { expect, test } from "vitest";

// The text of a callout includes its visually hidden text, which screen readers
// read, so the type word must be in it exactly once.
function countWord(element: HTMLElement, word: string) {
  return (element.textContent ?? "").split(word).length - 1;
}

test("renders each type as a note with its type word as the title", () => {
  const notes = q.within(q.article("Types")).note.all();
  const words = ["Note", "Tip", "Important", "Warning", "Caution"];
  expect(notes).toHaveLength(words.length);
  for (const [index, word] of words.entries()) {
    const note = notes[index];
    if (!note) continue;
    expect(q.within(note).text(word)).toBeInTheDocument();
    expect(countWord(note, word)).toBe(1);
  }
});

test("says the type word once before a custom title", () => {
  const note = q.within(q.article("Custom title")).note();
  expect(note).toHaveTextContent(/^Warning: Preview links are public/);
  expect(countWord(note, "Warning")).toBe(1);
});

test("renders a custom title as a heading", () => {
  const box = q.within(q.article("Heading title"));
  expect(box.heading("Delete the workspace")).toBeInTheDocument();
  expect(box.note()).toHaveTextContent(/^Caution: Delete the workspace/);
  expect(countWord(box.note(), "Caution")).toBe(1);
});

test("renders the default title as a heading", () => {
  const box = q.within(q.article("Default heading title"));
  expect(box.heading("Tip")).toBeInTheDocument();
  expect(countWord(box.note(), "Tip")).toBe(1);
});

test("keeps the type word of a hidden title", () => {
  const note = q.within(q.article("Hidden title")).note();
  expect(note).toHaveTextContent(/^Note/);
  expect(countWord(note, "Note")).toBe(1);
});

test("keeps the default title next to a wrapped title", () => {
  const box = q.within(q.article("Wrapped title"));
  expect(box.heading("Billing moves to the new plan")).toBeInTheDocument();
  expect(box.text("Important")).toBeInTheDocument();
  expect(countWord(box.note(), "Important")).toBe(1);
});

test("hides the icons from assistive technology", () => {
  const notes = q.note.all();
  expect(notes.length).toBeGreaterThan(0);
  for (const note of notes) {
    for (const icon of note.querySelectorAll("svg")) {
      expect(icon.closest("[aria-hidden='true']")).not.toBeNull();
    }
  }
});

test("renders a neutral callout without a type word", () => {
  const [withIcon, textOnly] = q.within(q.article("No type")).note.all();
  expect(withIcon).toHaveTextContent(/^What's new/);
  expect(withIcon?.querySelector("svg")).not.toBeNull();
  expect(textOnly).toHaveTextContent(/^A neutral callout with text only\.$/);
  expect(textOnly?.querySelector("svg")).toBeNull();
});

test("replaces or hides the icon of the type", () => {
  const [custom, hidden] = q.within(q.article("Icon")).note.all();
  expect(custom?.querySelector("svg")).not.toBeNull();
  expect(custom).toHaveTextContent(/^Note/);
  expect(hidden?.querySelector("svg")).toBeNull();
  expect(hidden).toHaveTextContent(/^Note/);
});

test("takes the role that a caller passes", () => {
  const box = q.within(q.article("Role"));
  expect(box.complementary("Release notes")).toHaveTextContent(
    /^NoteVersion 2 adds dark mode\.$/,
  );
  expect(box.note.maybe()).toBeNull();
});
