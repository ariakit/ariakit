import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { setScrollbar } from "../dialog-nested-variants/scrollbar.test-helper.ts";

// https://github.com/ariakit/ariakit/issues/8659
test("padding fallback keeps body styles set while the dialog was open", async () => {
  setScrollbar({ gutter: false });
  const accentPreview = page.getByText("Accent preview");
  const accent = { color: "rgb(220, 38, 38)" };
  await page.getByRole("button", { name: "Open settings" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Settings" }))
    .toBeVisible();
  await expect.element(document.body).toHaveStyle("padding-right: 16px");
  await page.getByRole("button", { name: "Use red accent" }).click();
  await expect.element(accentPreview).toHaveStyle(accent);
  await page.getByRole("button", { name: "Close" }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.poll(() => document.body.style.paddingRight).toBe("");
  await expect.element(accentPreview).toHaveStyle(accent);
});
