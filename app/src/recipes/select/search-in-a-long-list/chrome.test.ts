import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Time zone", exact: true });
const search = page.getByRole("combobox", { name: "Search time zones" });
const time = page
  .getByRole("region", { name: "Film photography for beginners" })
  .getByRole("status")
  .first();

function getOption(city: string) {
  return page.getByRole("option", { name: new RegExp(`^${city}`) });
}

test("finds a city by its country and shows the local time", async () => {
  await expect.element(time).toMatchTextContent("18:00");
  await select.click();
  await expect.element(search).toHaveFocus();
  // The popup opens at the selected city.
  await expect.element(getOption("Lisbon")).toBeInViewport();
  await expect
    .element(getOption("Lisbon"))
    .toHaveAttribute("aria-selected", "true");

  await userEvent.keyboard("japan");
  await expect.element(page.getByRole("option")).toHaveLength(1);
  await expectActiveDescendant(getOption("Tokyo"));
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toMatchTextContent("Tokyo");
  await expect.element(select).toHaveFocus();
  // It's already the next day there.
  await expect.element(time).toMatchTextContent("03:00");
  await expect.element(time).toMatchTextContent("Friday, 15 January");

  // The next search starts with an empty text and the whole list.
  await select.click();
  await expect.element(search).toHaveValue("");
  await expect.element(getOption("Lisbon")).toBeInTheDocument();
});

test("finds the cities of an offset", async () => {
  await select.click();
  await userEvent.keyboard("+5:30");
  await expect.element(page.getByRole("option")).toHaveLength(1);
  await expect.element(getOption("Mumbai")).toBeVisible();
});

test("keeps the value when no city matches", async () => {
  await select.click();
  await userEvent.keyboard("atlantis");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("dialog", { name: "Time zone" }))
    .toMatchTextContent("No cities found");
  await expect
    .element(page.getByRole("status").last())
    .toHaveTextContent("No cities found");
  await userEvent.keyboard("{Escape}");
  await expect.element(search).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent("Lisbon");
});
