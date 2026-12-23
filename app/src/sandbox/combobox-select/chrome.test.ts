import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const cases = [
  ["Provider favorite fruit", "Search provider fruits"],
  ["Store favorite fruit", "Search store fruits"],
] as const;

for (const [label, searchLabel] of cases) {
  // https://github.com/ariakit/ariakit/issues/6902
  test(`${label} reflects the popup role when opened`, async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    // Read the role as soon as the dialog appears. A retry could miss a
    // temporary listbox fallback.
    expect(
      !!page
        .getByRole("dialog", { name: label })
        .query()
        ?.checkVisibility({ visibilityProperty: true }),
    ).toBe(true);
    expect(select.element().getAttribute("aria-haspopup")).toBe("dialog");
  });

  test(`${label} auto-selects and restores filtered values`, async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await userEvent.keyboard("cho");
    await expect
      .element(page.getByRole("option", { name: "Chocolate" }))
      .toHaveAttribute("data-active-item");
    await userEvent.keyboard("{Enter}");

    await select.click();
    await expect
      .element(page.getByRole("option", { name: "Chocolate" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveValue("");
  });
}

describe.each(cases)("%s", (label, searchLabel) => {
  test("opens and closes with the pointer and keyboard", async () => {
    const select = page.getByRole("combobox", { name: label });
    await expect
      .element(page.getByRole("dialog", { name: label }))
      .not.toBeInTheDocument();

    await select.click();
    await expect
      .element(page.getByRole("dialog", { name: label }))
      .toBeVisible();
    await expect
      .element(page.getByRole("listbox", { name: label }))
      .toBeVisible();
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveFocus();
    await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));

    await select.click();
    await expect
      .element(page.getByRole("dialog", { name: label }))
      .not.toBeInTheDocument();
    await expect.element(select).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("dialog", { name: label }))
      .toBeVisible();
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(select).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("dialog", { name: label }))
      .not.toBeInTheDocument();
  });

  test("filters, commits, and restores the selected item", async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await userEvent.keyboard("gr");
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveValue("gr");
    await expectActiveDescendant(page.getByRole("option", { name: "Grape" }));
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(
      page.getByRole("option", { name: "Green apple" }),
    );
    await userEvent.keyboard("{Enter}");
    await expect.element(select).toMatchTextContent("Green apple");
    // The select takes focus back after it shows the new value.
    await expect.element(select).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveValue("");
    await expectActiveDescendant(
      page.getByRole("option", { name: "Green apple" }),
    );
    await userEvent.keyboard("o");
    await expectActiveDescendant(page.getByRole("option", { name: "Onion" }));
  });

  test("resets filtering and focus when reopened", async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await userEvent.keyboard("f");
    await expectActiveDescendant(page.getByRole("option", { name: "Fish" }));
    await userEvent.keyboard("{Escape}");
    await expect.element(select).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveFocus();
    await expect
      .element(page.getByRole("combobox", { name: searchLabel }))
      .toHaveValue("");
    await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
  });

  test("auto-selects while the search input owns focus", async () => {
    await page.getByRole("combobox", { name: label }).click();
    await userEvent.keyboard("p");
    await expectActiveDescendant(page.getByRole("option", { name: "Pasta" }));
    await userEvent.keyboard("i");
    await expectActiveDescendant(
      page.getByRole("option", { name: "Pineapple" }),
    );
  });
});
