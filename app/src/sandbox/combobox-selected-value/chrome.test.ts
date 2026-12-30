import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const favorite = page.getByRole("combobox", { name: "Favorite fruit" });
const rendered = page.getByRole("status", { name: "Rendered favorite fruit" });
const banana = page.getByRole("option", { name: "Banana" });
const preview = page.getByRole("combobox", { name: "Preview fruit" });

const apple = page.getByRole("option", { name: "Apple" });

test("renders fallback, selected value, and item state", async () => {
  await expect.element(favorite).toMatchTextContent("Apple");
  await expect.element(rendered).toMatchTextContent("Rendered fruit: Apple");

  await favorite.click();

  await expect.element(apple).toMatchTextContent("✓");
  await expect.element(banana).not.toMatchTextContent("✓");
  await expect.element(apple.getByCss("[data-selected]")).toBeInTheDocument();

  await banana.click();

  await expect.element(favorite).toMatchTextContent("Banana");
  await expect.element(rendered).toMatchTextContent("Rendered fruit: Banana");

  await favorite.click();
  await page.getByRole("option", { name: "Clear selection" }).click();

  await expect.element(favorite).toMatchTextContent("No fruit");
  await expect.element(rendered).toMatchTextContent("Rendered fruit: No fruit");
});

test("heading labels the popover and nested list", async () => {
  await favorite.click();

  await expect
    .element(page.getByRole("dialog", { name: "Fruit options" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("listbox", { name: "Fruit options" }))
    .toBeVisible();

  await page.getByRole("button", { name: "Dismiss fruit options" }).click();

  await expect
    .element(page.getByRole("dialog", { name: "Fruit options" }))
    .not.toBeInTheDocument();
});

test("restores the selected value on Escape", async () => {
  await preview.click();
  await userEvent.keyboard("{ArrowDown}");

  await expect.element(preview).toMatchTextContent("Banana");

  await userEvent.keyboard("{Escape}");

  await expect.element(preview).toMatchTextContent("Apple");
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3647555720
test("keeps a disabled filterable select out of the tab order", async () => {
  const select = page.getByRole("combobox", { name: "Disabled fruit" });
  await expect.element(select).toBeDisabled();

  page
    .getByRole("textbox", { name: "Before disabled select" })
    .element()
    .focus();
  await userEvent.tab();

  await expect
    .element(page.getByRole("textbox", { name: "After disabled select" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3647555511
test("preserves the input value when resetValueOnSelect is false", async () => {
  const input = page.getByRole("combobox", { name: "Persistent fruit filter" });
  await userEvent.type(input, "ap");
  await apple.click();

  await expect.element(input).toHaveValue("ap");
});

// https://github.com/ariakit/ariakit/pull/6832
test("preserves a select input value when resetValueOnSelect is false", async () => {
  await page.getByRole("combobox", { name: "Persistent select fruit" }).click();
  const input = page.getByRole("combobox", {
    name: "Persistent select fruit filter",
  });
  await userEvent.type(input, "ap");
  await apple.click();

  await expect.element(input).toHaveValue("ap");
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3649285821
test("keeps the selected value on Escape without a select", async () => {
  await page.getByRole("combobox", { name: "Plain fruit filter" }).click();
  await banana.click();

  await expect
    .element(page.getByRole("status", { name: "Plain fruit selection" }))
    .toMatchTextContent("Banana");

  await userEvent.keyboard("{Escape}");

  await expect
    .element(page.getByRole("status", { name: "Plain fruit selection" }))
    .toMatchTextContent("Banana");
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3647556185
test("preserves aria-selected on menu-role multi-select items", async () => {
  await page.getByRole("combobox", { name: "Menu fruit filter" }).click();

  await expect
    .element(page.getByRole("menuitem", { name: "Apple" }))
    .toHaveAttribute("aria-selected", "true");
});

// The selection re-renders the items synchronously, so the click that reaches
// the limit must already use the updated hideOnClick prop.
test("closes on the click that reaches a selection limit", async () => {
  const popover = page.getByRole("listbox", { name: "Toppings" });
  await page.getByRole("combobox", { name: "Two toppings" }).click();
  await page.getByRole("option", { name: "Basil" }).click();
  await expect
    .element(page.getByRole("option", { name: "Basil" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(popover).toHaveAttribute("data-open");
  await page.getByRole("option", { name: "Olives" }).click();
  await expect.element(popover).not.toBeInTheDocument();
});
