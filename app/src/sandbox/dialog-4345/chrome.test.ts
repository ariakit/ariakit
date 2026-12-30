import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { setScrollbar } from "../dialog-nested-variants/scrollbar.test-helper.ts";

// https://github.com/ariakit/ariakit/issues/4345
test("scroll lock preserves the html element's inline overflow-y", async () => {
  setScrollbar();
  const { documentElement } = document;
  await expect.element(documentElement).toHaveStyle("overflow-y: scroll");
  await page.getByRole("button", { name: "Show modal" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Dialog" }))
    .toBeVisible();
  await expect.element(documentElement).toHaveStyle({
    scrollbarGutter: "stable",
    overflowX: "hidden",
    overflowY: "hidden",
  });
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(documentElement).toHaveStyle("overflow-y: scroll");
  expect(documentElement.style.scrollbarGutter).toBe("");
  expect(documentElement.style.overflowX).toBe("");
});

// https://github.com/ariakit/ariakit/issues/4345
test("fallback scroll lock also hides the html overflow", async () => {
  setScrollbar({ gutter: false });
  const { documentElement, body } = document;
  await page.getByRole("button", { name: "Show modal" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Dialog" }))
    .toBeVisible();
  // The page scrolls through the html element, so hiding body overflow alone
  // would still let the page scroll.
  expect(documentElement.style.getPropertyValue("--scrollbar-width")).toBe(
    "16px",
  );
  await expect.element(documentElement).toHaveStyle("overflow-y: hidden");
  expect(documentElement.style.scrollbarGutter).toBe("");
  await expect
    .element(body)
    .toHaveStyle({ overflowY: "hidden", paddingRight: "16px" });
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(documentElement).toHaveStyle("overflow-y: scroll");
  expect(documentElement.style.getPropertyValue("--scrollbar-width")).toBe("");
  expect(body.style.overflowY).toBe("");
  expect(body.style.paddingRight).toBe("");
});
