import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("turning off selection sizing restores the original popover constraints", async () => {
  await page.viewport(1280, 720);
  await page
    .getByRole("combobox", { name: "Layout" })
    .selectOptions("Selection details");

  const button = page.getByRole("button", { name: "Selected event" });
  const dialog = page.getByRole("dialog", { name: "Design review" });
  const close = dialog.getByRole("button", { name: "Close" });
  await expect.element(button).toHaveAttribute("aria-haspopup", "dialog");
  await button.click();
  await expect.element(close).toHaveFocus();
  await expect.element(dialog).toHaveAccessibleDescription("Friday at noon");
  await expect
    .element(button)
    .toHaveAttribute("aria-controls", dialog.element().id);
  await expect.element(button).toHaveAttribute("aria-expanded", "true");

  const wrapper = dialog.element().parentElement;
  if (!wrapper) {
    throw new Error("Missing popover wrapper");
  }

  // The selection ends at 140px. The arrow takes 10px and the gutter 4px.
  await expect.poll(() => wrapper.getBoundingClientRect().top).toBe(154);
  const style = wrapper.style;
  expect(style.position).toBe("fixed");
  expect(style.width).toBe("240px");
  expect(style.getPropertyValue("--popover-overflow-padding")).toBe("16px");
  expect(style.maxHeight).toBe(
    style.getPropertyValue("--popover-available-height"),
  );
  expect(style.maxWidth).toBe(
    style.getPropertyValue("--popover-available-width"),
  );

  await dialog.getByRole("checkbox", { name: "Fit selection" }).click();
  await expect.poll(() => style.width).toBe("320px");
  expect(style.maxHeight).toBe("240px");
  expect(style.maxWidth).toBe("");
  await expect
    .poll(() => style.getPropertyValue("--popover-overflow-padding"))
    .toBe("24px");
  await close.click();
  await expect.element(button).toHaveFocus();
  await expect
    .element(page.getByRole("dialog", { includeHidden: true }))
    .not.toBeInTheDocument();
});
