import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

test("starts without filters", async () => {
  await expect
    .element(
      page
        .getByRole("group", { name: "Checkbox filters" })
        .getByRole("button", { name: "Filters (0)" }),
    )
    .toBeVisible();
  await expect
    .element(
      page
        .getByRole("group", { name: "Click filters" })
        .getByRole("button", { name: "Filters (0)" }),
    )
    .toBeVisible();
});

// examples/select-menu-default-open/test.ts
test("checkbox menu adds an open filter and commits its value", async () => {
  const filters = page.getByRole("group", { name: "Checkbox filters" });
  await filters.getByRole("button", { name: "Filters (0)" }).click();
  await filters.getByRole("menuitemcheckbox", { name: "Language" }).click();

  const select = filters.getByRole("combobox", { name: "Language:" });
  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await expect.element(select).toMatchTextContent("Language: Choose one");
  const listbox = filters.getByRole("listbox", { name: "Language:" });
  await userEvent.type(select, "fr");
  await expectActiveDescendant(listbox.getByRole("option", { name: "French" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toMatchTextContent("Language: French");
  await expect
    .element(filters.getByRole("button", { name: "Filters (1)" }))
    .toBeVisible();
});

// examples/select-menu-default-open-click/test.ts
test("click menu removes an uncommitted filter on outside click", async () => {
  const filters = page.getByRole("group", { name: "Click filters" });
  await filters.getByRole("button", { name: "Filters (0)" }).click();
  await filters.getByRole("menuitem", { name: "Language" }).click();

  await expect
    .element(filters.getByRole("combobox", { name: "Language:" }))
    .toHaveAttribute("aria-expanded", "true");
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect
    .element(filters.getByRole("button", { name: "Filters (0)" }))
    .toBeVisible();
  await expect
    .element(filters.getByRole("combobox", { name: "Language:" }))
    .not.toBeInTheDocument();
});

for (const mode of ["Checkbox", "Click"]) {
  test(`${mode.toLowerCase()} menu removes an uncommitted keyboard filter`, async () => {
    const filters = page.getByRole("group", { name: `${mode} filters` });

    await filters.getByRole("button", { name: "Filters (0)" }).click();
    await userEvent.click(
      mode === "Checkbox"
        ? page.getByRole("menuitemcheckbox", { name: "Status" })
        : page.getByRole("menuitem", { name: "Status" }),
    );
    await expect
      .element(filters.getByRole("combobox", { name: "Status:" }))
      .toHaveFocus();
    await userEvent.tab();
    await expect
      .element(filters.getByRole("combobox", { name: "Status:" }))
      .not.toBeInTheDocument();
    await expect
      .element(filters.getByRole("button", { name: "Filters (0)" }))
      .toBeVisible();
  });
}

test("click menu manages multiple filters", async () => {
  const filters = page.getByRole("group", { name: "Click filters" });

  await filters.getByRole("button", { name: "Filters (0)" }).click();
  await page.getByRole("menuitem", { name: "Language" }).click();
  await userEvent.type(
    filters.getByRole("combobox", { name: "Language:" }),
    "fr",
  );
  await userEvent.keyboard("{Enter}");
  await expect
    .element(filters.getByRole("combobox", { name: "Language:" }))
    .toMatchTextContent("Language: French");

  await filters.getByRole("button", { name: "Filters (1)" }).click();
  await page.getByRole("menuitem", { name: "Author" }).click();
  await userEvent.type(
    filters.getByRole("combobox", { name: "Author:" }),
    "ja",
  );
  await expectActiveDescendant(page.getByRole("option", { name: "Jane Doe" }));
  await userEvent.keyboard("{Enter}");
  await expect
    .element(filters.getByRole("combobox", { name: "Author:" }))
    .toMatchTextContent("Author: Jane Doe");
  await expect
    .element(filters.getByRole("button", { name: "Filters (2)" }))
    .toBeVisible();

  await filters.getByRole("button", { name: "Remove Language filter" }).click();
  await expect
    .element(filters.getByRole("combobox", { name: "Language:" }))
    .not.toBeInTheDocument();
  await filters.getByRole("button", { name: "Filters (1)" }).click();
  await page.getByRole("menuitem", { name: "Clear all" }).click();
  await expect
    .element(filters.getByRole("button", { name: "Filters (0)" }))
    .toHaveFocus();
});
