import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

const csv = `Customer,Plan,Seats
"Northwind, Inc.",Business,48
Blue Harbor,Team,12
Kestrel Labs,Business,95
Juniper & Co,Starter,3`;

const tsv = `Customer\tPlan\tSeats
Northwind, Inc.\tBusiness\t48
Blue Harbor\tTeam\t12
Kestrel Labs\tBusiness\t95
Juniper & Co\tStarter\t3`;

const json = [
  { customer: "Northwind, Inc.", plan: "Business", seats: 48 },
  { customer: "Blue Harbor", plan: "Team", seats: 12 },
  { customer: "Kestrel Labs", plan: "Business", seats: 95 },
  { customer: "Juniper & Co", plan: "Starter", seats: 3 },
];

const getCopy = (name: string) =>
  page.getByRole("button", { name, exact: true });
const getArrow = () => page.getByRole("combobox", { name: "Copy as" });
const getOption = (name: RegExp) => page.getByRole("option", { name });

testClipboard("copies CSV by default", async ({ clipboard }) => {
  await getCopy("Copy CSV").click();
  await expect.element(getCopy("Copied")).toBeVisible();
  expect(await clipboard.readText()).toBe(csv);
  await expect.element(getCopy("Copy CSV"), { timeout: 4000 }).toBeVisible();
});

testClipboard(
  "copies a chosen format at once and keeps it in the button",
  async ({ clipboard }) => {
    const button = getCopy("Copy CSV").element();
    const arrowBefore = getBox(getArrow());
    await getArrow().click();
    await expect
      .element(getOption(/^CSV/))
      .toHaveAttribute("aria-selected", "true");
    await getOption(/^JSON/).click();
    await expect.element(getCopy("Copied")).toHaveFocus();
    expect(getCopy("Copied").element()).toBe(button);
    await expect.element(page.getByRole("listbox")).toHaveLength(0);
    expect(JSON.parse(await clipboard.readText())).toEqual(json);
    // The closed list doesn't take the focus back.
    await expect.element(getCopy("Copy JSON"), { timeout: 4000 }).toHaveFocus();
    // The click on the option can scroll the page, so compare only the inline
    // position. The longer label grows to the other side.
    const arrowAfter = getBox(getArrow());
    expect(arrowAfter.x).toBe(arrowBefore.x);
    expect(arrowAfter.width).toBe(arrowBefore.width);
    await clipboard.writeText("before");
    await getCopy("Copy JSON").click();
    await expect.element(getCopy("Copied")).toBeVisible();
    expect(JSON.parse(await clipboard.readText())).toEqual(json);
  },
);

testClipboard("copies with the keyboard", async ({ clipboard }) => {
  await userEvent.tab();
  await expect.element(getCopy("Copy CSV")).toHaveFocus();
  await userEvent.tab();
  await expect.element(getArrow()).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(getOption(/^CSV/)).toHaveAttribute("data-active-item");
  await userEvent.keyboard("{End}");
  await expect.element(getOption(/^TSV/)).toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Enter}");
  await expect.element(getCopy("Copied")).toHaveFocus();
  expect(await clipboard.readText()).toBe(tsv);
});

testClipboard(
  "closes on Escape without a copy or a new format",
  async ({ clipboard }) => {
    await clipboard.writeText("before");
    await getArrow().click();
    await expect.element(page.getByRole("listbox")).toBeVisible();
    await userEvent.keyboard("{ArrowDown}{Escape}");
    await expect.element(page.getByRole("listbox")).toHaveLength(0);
    await expect.element(getArrow()).toHaveFocus();
    await expect.element(getCopy("Copy CSV")).toBeVisible();
    // The browser handles clipboard calls in order, so a single read comes
    // after any copy that the key started.
    expect(await clipboard.readText()).toBe("before");
  },
);

testClipboard(
  "doesn't change the format from the closed arrow",
  async ({ clipboard }) => {
    await clipboard.writeText("before");
    getArrow().element().focus();
    await userEvent.keyboard("j");
    // Typing on a select changes its value without a list. No state tracks a
    // change that must not happen, so wait for the typeahead to end, which
    // takes 500ms.
    await new Promise((resolve) => setTimeout(resolve, 600));
    await expect.element(getCopy("Copy CSV")).toBeVisible();
    expect(await clipboard.readText()).toBe("before");
  },
);
