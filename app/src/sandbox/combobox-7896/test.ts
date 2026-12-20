import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7896
test("keyboard navigation follows reordered items", async () => {
  const combobox = page.getByRole("combobox", { name: "Project" });
  await combobox.click();
  const popover = page.getByRole("listbox", { name: "Projects" });

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Beta" }))
    .toHaveAttribute("data-active-item");

  await page.getByRole("button", { name: "Refresh results" }).click();
  const options = popover.getByRole("option").elements();
  expect(options.map((option) => option.textContent)).toEqual([
    "Alpha",
    "Beta",
    "Delta",
    "Charlie",
  ]);
  await expect.element(combobox).toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "Beta" }))
    .toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Delta" }))
    .toHaveAttribute("data-active-item");

  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("status")).toMatchTextContent("Delta");
});
