import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const form = page.getByRole("form", { name: "Coffee subscription" });

function getSelect(name: string) {
  return page.getByRole("combobox", { name });
}

function getFormValues() {
  const element = form.element();
  if (!(element instanceof HTMLFormElement)) return null;
  return Object.fromEntries(new FormData(element));
}

test("updates the price and the values of the form", async () => {
  await expect.element(form.getByRole("status")).toMatchTextContent("$21");
  expect(getFormValues()).toEqual({
    size: "500 g",
    grind: "Whole beans",
    schedule: "Every 2 weeks",
  });

  await getSelect("Bag").click();
  const option = page.getByRole("option", { name: "1 kg" });
  await expect.element(option).toHaveAttribute("aria-selected", "false");
  await option.click();
  await expect.element(getSelect("Bag")).toMatchTextContent("1 kg");
  await expect.element(form.getByRole("status")).toMatchTextContent("$38");

  await getSelect("Delivery").click();
  await page.getByRole("option", { name: "Every month" }).click();
  await expect
    .element(form.getByRole("status"))
    .toMatchTextContent("every month");
  expect(getFormValues()).toEqual({
    size: "1 kg",
    grind: "Whole beans",
    schedule: "Every month",
  });
});

test("chooses an option with the keyboard", async () => {
  const select = getSelect("Grind");
  const getOption = (name: string) => page.getByRole("option", { name });
  await page.getByText("Grind", { exact: true }).click();
  // The select keeps the focus, and points at the active option.
  await expect.element(select).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expectActiveDescendant(getOption("Whole beans"));
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expectActiveDescendant(getOption("Filter"));
  // Moving through the options chooses nothing yet.
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent("Whole beans");

  await userEvent.keyboard("{Enter}");
  await expectActiveDescendant(getOption("Whole beans"));
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect.element(select).toMatchTextContent("Espresso");
  await expect.element(select).toHaveFocus();
});
