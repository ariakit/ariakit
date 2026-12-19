import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("uses native CSS for DOM focus", async () => {
  const bold = page.getByRole("button", { name: "Native Bold" });
  bold.element().focus();
  await expect.element(bold).toHaveFocus();
  await expect.element(bold).not.toHaveAttribute("data-focus");
  await expect.element(bold).toHaveStyle("background-color: rgb(36, 92, 170)");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Native Italic" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Native Italic" }))
    .not.toHaveAttribute("data-focus");
});

for (const name of ["Native", "Virtual"]) {
  test(`supplements ${name} hover focus`, async () => {
    await page.getByRole("button", { name: "Outside" }).click();
    const bold = page.getByRole("button", { name: `${name} Bold` });
    const italic = page.getByRole("button", { name: `${name} Italic` });
    await bold.hover();
    await expect.element(page.getByRole("toolbar", { name })).toHaveFocus();
    await expect.element(bold).toHaveAttribute("data-focus", "true");
    await expect
      .element(bold)
      .toHaveStyle("background-color: rgb(36, 92, 170)");
    await italic.hover();
    await expect.element(italic).toHaveAttribute("data-focus", "true");
    await expect.element(bold).not.toHaveAttribute("data-focus");
    await page.getByRole("button", { name: "Outside" }).hover();
    await expect.element(italic).not.toHaveAttribute("data-focus");
    await expect.element(italic).not.toHaveAttribute("data-active-item");
  });
}

test("styles a portalled combobox item while the input retains DOM focus", async () => {
  const input = page.getByRole("combobox", { name: "Fruit" });
  await input.click();
  await userEvent.keyboard("{ArrowDown}");
  const apple = page.getByRole("option", { name: "Apple" });
  await expect.element(apple).toHaveAttribute("data-focus", "true");
  await expect.element(input).toHaveFocus();
  await expect.element(input).not.toHaveAttribute("data-focus");
  await userEvent.keyboard("{ArrowDown}");
  const orange = page.getByRole("option", { name: "Orange" });
  await expect.element(orange).toHaveAttribute("data-focus", "true");
  await expect.element(apple).not.toHaveAttribute("data-focus");
  const element = orange.element();
  await page.getByRole("button", { name: "Outside" }).click();
  await expect.element(orange).toHaveLength(0);
  await expect.poll(() => element.getAttribute("data-focus")).toBeNull();
});

test("supplements virtual keyboard focus and clears on blur", async () => {
  const bold = page.getByRole("button", { name: "Virtual Bold" });
  const italic = page.getByRole("button", { name: "Virtual Italic" });
  await expect.element(bold).toHaveAttribute("data-active-item");
  await expect.element(bold).not.toHaveAttribute("data-focus");
  bold.element().focus();
  await expect
    .element(page.getByRole("toolbar", { name: "Virtual" }))
    .toHaveFocus();
  await expect.element(bold).toHaveAttribute("data-focus", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(italic).toHaveAttribute("data-focus", "true");
  await expect.element(bold).not.toHaveAttribute("data-focus");
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Remember Virtual Bold" }))
    .toHaveFocus();
  await expect.element(italic).not.toHaveAttribute("data-focus");
  await expect.element(italic).toHaveAttribute("data-active-item");
});

for (const name of ["Native", "Virtual"]) {
  test(`does not treat remembered ${name} activity as focus`, async () => {
    const button = page.getByRole("button", { name: `Remember ${name} Bold` });
    await button.click();
    await expect.element(button).toHaveFocus();
    await expect
      .element(page.getByRole("button", { name: `${name} Bold` }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("button", { name: `${name} Bold` }))
      .not.toHaveAttribute("data-focus");
  });
}

test("preserves focus styling on rerender and clears it on item removal", async () => {
  const bold = page.getByRole("button", { name: "Virtual Bold" });
  const original = bold.element();
  original.focus();
  await expect.element(bold).toHaveAttribute("data-focus", "true");
  await userEvent.keyboard("{F2}");
  await expect.element(page.getByText("Virtual revision: 1")).toBeVisible();
  expect(bold.element()).toBe(original);
  expect(original).toHaveAttribute("data-focus", "true");
  await userEvent.keyboard("{Delete}");
  await expect.element(original).not.toBeInTheDocument();
  expect(original).not.toHaveAttribute("data-focus");
  await expect
    .element(page.getByRole("toolbar", { name: "Virtual" }))
    .toHaveFocus();
});

test("clears focus styling when composite behavior is disabled", async () => {
  const bold = page.getByRole("button", { name: "Virtual Bold" });
  bold.element().focus();
  await expect.element(bold).toHaveAttribute("data-focus", "true");
  await userEvent.keyboard("{Escape}");
  await expect.element(bold).not.toHaveAttribute("data-focus");
  await expect.element(bold).toHaveAttribute("data-active-item");
});
