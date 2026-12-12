import { click, press, q, type } from "@ariakit/test";
import { expect, test } from "vitest";

test("filters the issues as people type", async () => {
  expect(q.listitem.all()).toHaveLength(5);
  await click(q.searchbox("Search issues"));
  await type("menu");
  expect(q.listitem.all()).toHaveLength(1);
  expect(q.listitem()).toHaveTextContent("Menu is narrower than its button");
});

test("leaves the field at the ends of its text with the arrow keys", async () => {
  await press.Tab();
  expect(q.searchbox("Search issues")).toHaveFocus();
  await type("ab");
  await press.ArrowLeft();
  expect(q.searchbox("Search issues")).toHaveFocus();
  await press.ArrowRight();
  await press.ArrowRight();
  expect(q.button("Status")).toHaveFocus();
});

test("filters the issues by status from the menu", async () => {
  await click(q.button("Status"));
  await click(q.menuitemcheckbox("Open"));
  expect(q.menuitemcheckbox("Open")).toHaveAttribute("aria-checked", "false");
  expect(q.listitem.all()).toHaveLength(2);
  await click(q.menuitemcheckbox("Closed"));
  expect(q.listitem()).toHaveTextContent("No issues match these filters.");
});

test("switches the view and adds an issue", async () => {
  await click(q.radio("Board view"));
  expect(q.radio("Board view")).toHaveAttribute("aria-checked", "true");
  expect(q.radio("List view")).toHaveAttribute("aria-checked", "false");
  await click(q.button("New issue"));
  expect(q.listitem.all()).toHaveLength(6);
  expect(q.listitem.all()[0]).toHaveTextContent("Untitled issue#183");
});
