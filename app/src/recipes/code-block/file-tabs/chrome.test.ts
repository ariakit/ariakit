import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard("copies the selected file", async ({ clipboard }) => {
  await page.getByRole("tab", { name: "toggle.css" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "toggle.css" }))
    .toBeVisible();
  await page.getByRole("button", { name: "Copy toggle.css" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copied" }))
    .toBeVisible();
  const copied = await clipboard.readText();
  expect(copied).toMatch(/^\.toggle \{\n {2}display: grid;/);
});

test("moves between files with the arrow keys", async () => {
  await page.getByRole("tab", { name: "toggle.tsx" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "use-toggle.ts" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "use-toggle.ts" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("tabpanel", { name: "toggle.tsx" }))
    .not.toBeInTheDocument();
  // The scroll area of the file in the panel is the next tab stop. The copy
  // button shows over the code, so it comes after it.
  await userEvent.tab();
  await expect
    .element(page.getByRole("region", { name: "use-toggle.ts" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Copy use-toggle.ts" }))
    .toHaveFocus();
});

test("puts a hidden pipe before each file tab after the first", async () => {
  expect(
    page.getByRole("tab", { name: "toggle.tsx" }).element()
      .previousElementSibling,
  ).toBeNull();
  for (const name of ["use-toggle.ts", "toggle.css"]) {
    const mark = page
      .getByRole("tab", { name })
      .element().previousElementSibling;
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).not.toHaveRole("tab");
  }
  await expect.element(page.getByRole("tab")).toHaveLength(3);
});

testClipboard("copies the hook from the second tab", async ({ clipboard }) => {
  await page.getByRole("tab", { name: "use-toggle.ts" }).click();
  // Only the panel that shows has a copy button, which names its tab.
  await expect
    .element(page.getByRole("button", { name: /^Copy / }))
    .toHaveLength(1);
  await page.getByRole("button", { name: "Copy use-toggle.ts" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copied" }))
    .toBeInTheDocument();
  expect(await clipboard.readText()).toMatch(
    /^import \{ useCallback, useState \} from "react";\n/,
  );
});
