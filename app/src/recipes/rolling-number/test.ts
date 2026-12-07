import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

function getDigitWindows() {
  return Array.from(document.querySelectorAll(".ui-rolling-number-digit"));
}

/** Expects the same window elements, not new windows with the same markup. */
function expectSameWindows(windows: Element[]) {
  const currentWindows = getDigitWindows();
  expect(currentWindows).toHaveLength(windows.length);
  for (const [index, element] of windows.entries()) {
    expect(currentWindows[index]).toBe(element);
  }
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
  expectSameWindows(windows);
  await click(q.button("Unfollow"));
  expect(q.text("1,299")).toBeInTheDocument();
  expectSameWindows(windows);
});
