import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

test("keeps the text layer transparent in forced colors", async () => {
  await commands.emulateMedia({ forcedColors: "active" });
  const text = page.getByCss(".ui-rolling-number-text");
  await expect.element(text).toHaveTextContent("1,299");
  await expect
    .poll(() => getComputedStyle(text.element()).color)
    .toBe("rgba(0, 0, 0, 0)");
});

testClipboard("copies the number as text", async ({ clipboard }) => {
  const number = page.getByCss(".ui-rolling-number");
  await number.dblClick();
  await userEvent.copy();
  const copied = await clipboard.readText();
  expect(copied).toBe("1,299");
});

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

test("renders the value as one piece of text", async () => {
  await expect.element(page.getByText("1,299")).toBeInTheDocument();
  // The visual layer has no text of its own, so the number is not read twice.
  const visual = document.querySelector(".ui-rolling-number-visual");
  expect(visual).toHaveAttribute("aria-hidden", "true");
  expect(visual?.textContent).toBe("");
  await expect.element(page.getByRole("status")).not.toBeInTheDocument();
});

test("updates the text and keeps the digit windows of each place", async () => {
  const windows = getDigitWindows();
  expect(windows).toHaveLength(4);
  await page.getByRole("button", { name: "Follow" }).click();
  await expect.element(page.getByText("1,300")).toBeInTheDocument();
  // Each place keeps its window, so its strip rolls from the digit it shows.
  expectSameWindows(windows);
  await page.getByRole("button", { name: "Unfollow" }).click();
  await expect.element(page.getByText("1,299")).toBeInTheDocument();
  expectSameWindows(windows);
});
