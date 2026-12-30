import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Seat preference" });
const windowSeat = page.getByRole("option", { name: "Window" });
const aisle = page.getByRole("option", { name: "Aisle" });

test("skips the disabled seat and selects on Enter", async () => {
  await select.click();
  await expectActiveDescendant(windowSeat);
  await expect
    .element(page.getByRole("option", { name: "Middle" }))
    .toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(aisle);
  await expect.element(windowSeat).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toHaveTextContent("Aisle");
  await expect.element(select).toHaveAttribute("aria-expanded", "false");
});

test("keeps the chosen seat on Escape", async () => {
  await select.click();
  await aisle.click();
  await expect.element(select).toHaveTextContent("Aisle");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await select.click();
  await expectActiveDescendant(aisle);
  await userEvent.keyboard("{ArrowUp}");
  await expectActiveDescendant(windowSeat);
  await userEvent.keyboard("{Escape}");
  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  await expect.element(select).toHaveTextContent("Aisle");
});
