import { click, press, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("picks a tool with its letter shortcut", async () => {
  await press.Tab();
  expect(q.radio("Move")).toHaveFocus();
  await press("r");
  expect(q.radio("Rectangle")).toHaveAttribute("aria-checked", "true");
  expect(q.radio("Move")).toHaveAttribute("aria-checked", "false");
  expect(q.status()).toHaveTextContent("Rectangle: Drag to draw a rectangle.");
});

// The shortcut checks a tool that the toolbar hasn't focused, and the toolbar
// keeps its one Tab stop on its own active item.
test("keeps the Tab stop after a shortcut picks another tool", async () => {
  await click(q.group("Canvas"));
  await press("p");
  expect(q.radio("Pen")).toHaveAttribute("aria-checked", "true");
  await press.Tab();
  expect(q.radio("Move")).toHaveFocus();
  // The checked tool isn't a second Tab stop. Nothing follows the toolbar in
  // this preview, so a second Tab would keep the focus on Move.
  expect(q.radio("Pen")).toHaveAttribute("tabindex", "-1");
});

test("moves through the tools without picking one", async () => {
  await press.Tab();
  await press.ArrowRight();
  expect(q.radio("Hand")).toHaveFocus();
  expect(q.radio("Move")).toHaveAttribute("aria-checked", "true");
  await press.Enter();
  expect(q.radio("Hand")).toHaveAttribute("aria-checked", "true");
});

test("shows the comments", async () => {
  const comments = q.button("Show comments");
  expect(comments).toHaveAttribute("aria-pressed", "false");
  await click(comments);
  expect(comments).toHaveAttribute("aria-pressed", "true");
  expect(q.status()).toHaveTextContent("Two comments show.");
});
