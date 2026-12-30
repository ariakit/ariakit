import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6868
test("skips a scrollable list by default", async () => {
  await page.getByRole("combobox", { name: "Default fruit" }).click();
  const input = page.getByRole("combobox", { name: "Search Default fruit" });
  const list = page.getByRole("listbox", { name: "Default fruit options" });
  await expect.element(input).toHaveFocus();
  await expect.element(list).toHaveAttribute("tabindex", "-1");
  expect(list.element().scrollHeight > list.element().clientHeight).toBe(true);

  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "After Default fruit options" }))
    .toHaveFocus();

  list.element().focus();
  await expect.element(list).not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/6868
test("skips an empty list by default", async () => {
  await page.getByRole("combobox", { name: "Default fruit" }).click();
  const input = page.getByRole("combobox", { name: "Search Default fruit" });
  const list = page.getByRole("listbox", { name: "Default fruit options" });
  await input.fill("zzzz");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("No results");
  await expect.element(list).toHaveAttribute("tabindex", "-1");

  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "After Default fruit options" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/6968#discussion_r3682117297
test("ignores an authored tabIndex", async () => {
  await page
    .getByRole("combobox", { name: "Authored tab index fruit" })
    .click();
  const input = page.getByRole("combobox", {
    name: "Search Authored tab index fruit",
  });
  const list = page.getByRole("listbox", {
    name: "Authored tab index fruit options",
  });
  await expect.element(input).toHaveFocus();

  await userEvent.tab();
  await expect
    .element(
      page.getByRole("button", {
        name: "After Authored tab index fruit options",
      }),
    )
    .toHaveFocus();
  await expect.element(list).toHaveAttribute("tabindex", "-1");
});

test("moves focus from a standalone list to the combobox", async () => {
  const combobox = page.getByRole("combobox", { name: "Standalone fruit" });
  const list = page.getByRole("listbox", { name: "Standalone fruit options" });

  await list.click();
  await expect.element(combobox).toHaveFocus();
});
