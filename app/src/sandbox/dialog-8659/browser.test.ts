import { expect, test } from "vitest";
import { page } from "vitest/browser";

const red = "rgb(220, 38, 38)";

// https://github.com/ariakit/ariakit/issues/8659
test("closing the dialog keeps body styles set while it was open", async () => {
  const dialog = page.getByRole("dialog", { name: "Settings" });

  const body = page.getByCss("body");
  const accentPreview = page.getByText("Accent preview");
  await page.getByRole("button", { name: "Open settings" }).click();
  await expect.element(dialog).toBeVisible();
  // The fullscreen preview doesn't overflow, so the scroll lock hides the body
  // overflow instead of reserving a scrollbar gutter on the html element.
  await expect.element(body).toHaveStyle("overflow-y: hidden");
  await page.getByRole("button", { name: "Use red accent" }).click();
  await expect
    .poll(() =>
      getComputedStyle(accentPreview.element()).getPropertyValue("color"),
    )
    .toBe(red);
  await page.getByRole("button", { name: "Close" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  // The lock restores all body properties it set in one step, so the visible
  // overflow shows that the restore already ran.
  await expect.element(body).toHaveStyle("overflow-y: visible");
  await expect
    .poll(() =>
      getComputedStyle(accentPreview.element()).getPropertyValue("color"),
    )
    .toBe(red);
});

// https://github.com/ariakit/ariakit/issues/8659
test("closing the dialog keeps the page's own body overflow longhand", async () => {
  const dialog = page.getByRole("dialog", { name: "Settings" });

  const body = page.getByCss("body");
  await page.getByRole("button", { name: "Clip horizontal overflow" }).click();
  await expect.element(body).toHaveStyle("overflow-x: hidden");
  await page.getByRole("button", { name: "Open settings" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(body).toHaveStyle("overflow-y: hidden");
  await page.getByRole("button", { name: "Close" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  // The lock restores both overflow longhands in one step, so the released
  // overflow-y shows that the restore already ran.
  await expect.element(body).not.toHaveStyle("overflow-y: hidden");
  await expect.element(body).toHaveStyle("overflow-x: hidden");
});
