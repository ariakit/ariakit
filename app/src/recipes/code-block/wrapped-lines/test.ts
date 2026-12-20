import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

test("keeps the copy button at the top of the code when the page scrolls", async () => {
  // The wrapped code is taller than this screen, so the page scrolls past the
  // top of the code.
  await page.viewport(700, 250);
  const code = page.getByCss("pre");
  const button = page.getByRole("button", { name: "Copy package.json" });
  const getOffset = () => {
    const codeBox = getBox(code);
    const buttonBox = getBox(button);
    return Math.round(buttonBox.y - codeBox.y);
  };
  const offset = getOffset();
  window.scrollTo(0, 200);
  expect(window.scrollY).toBeGreaterThan(0);
  expect(getOffset()).toBe(offset);
});

test("wrapped code is not a tab stop", async () => {
  await expect
    .element(page.getByRole("region", { name: "package.json" }))
    .not.toBeInTheDocument();
  expect(document.querySelector("pre")).not.toHaveAttribute("tabindex");
});

testClipboard("copies the file without line numbers", async ({ clipboard }) => {
  await page.getByRole("button", { name: "Copy package.json" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copied" }))
    .toBeInTheDocument();
  const copied = await clipboard.readText();
  expect(copied).toMatch(/^\{\n {2}"name": "pricing-page",/);
  expect(copied.split("\n")).toHaveLength(17);
});
