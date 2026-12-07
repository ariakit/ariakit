import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

function getDigitWindows() {
  return Array.from(document.querySelectorAll(".ui-rolling-number-digit"));
}

test("renders the value as one piece of text", () => {
  expect(q.text("1,299")).toBeInTheDocument();
  // The visual layer has no text of its own, so the number is not read twice.
  const visual = document.querySelector(".ui-rolling-number-visual");
  expect(visual).toHaveAttribute("aria-hidden", "true");
  expect(visual?.textContent).toBe("");
  expect(q.status.maybe()).not.toBeInTheDocument();
});

test("updates the text and keeps the digit windows of each place", async () => {
  const windows = getDigitWindows();
  expect(windows).toHaveLength(4);
  await click(q.button("Follow"));
  expect(q.text("1,300")).toBeInTheDocument();
  // Each place keeps its window, so its strip rolls from the digit it shows.
  expect(getDigitWindows()).toEqual(windows);
  await click(q.button("Unfollow"));
  expect(q.text("1,299")).toBeInTheDocument();
  expect(getDigitWindows()).toEqual(windows);
});
