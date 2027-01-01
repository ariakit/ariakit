import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectActiveDescendant,
  flushFrames,
} from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "Find your address" });
const status = page.getByRole("status");

test("searches and fills in the address", async () => {
  await input.click();
  await userEvent.keyboard("h");
  await expect.element(status).toHaveTextContent("");
  await userEvent.keyboard("arbor");
  await expect.element(status).toHaveTextContent("Searching…");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  await expect.element(status).toHaveTextContent("3 addresses found");
  await page.getByRole("option", { name: /4 Harbor Lane/ }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Street" }))
    .toHaveValue("4 Harbor Lane");
  await expect
    .element(page.getByRole("textbox", { name: "City" }))
    .toHaveValue("Fernhill");
  await expect
    .element(page.getByRole("textbox", { name: "Postcode" }))
    .toHaveValue("51870");
  // The chosen street is in the field, but nobody searches for it.
  await expect.element(input).toHaveValue("4 Harbor Lane");
  await expect.element(status).toHaveTextContent("");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  // The same street can be in another city, so people can search for it again.
  await input.fill("4 Harbor Lan");
  await userEvent.keyboard("e");
  await expect.element(status).toHaveTextContent("1 address found");
});

test("takes the first result with Enter", async () => {
  await input.click();
  await userEvent.keyboard("harbor");
  await expect.element(page.getByRole("option")).toHaveLength(3);
  await expectActiveDescendant(page.getByRole("option").first());
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("textbox", { name: "Street" }))
    .toHaveValue("12 Harbor Street");
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
});

test("starts a new search without the last results", async () => {
  await input.click();
  await userEvent.keyboard("harbor");
  await page.getByRole("option", { name: /4 Harbor Lane/ }).click();
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  await input.fill("station");
  await expect.element(status).toHaveTextContent("Searching…");
  // The popup would open with the last results in the frames after the status.
  await flushFrames();
  expect(page.getByRole("option").elements()).toHaveLength(0);
  await expect.element(page.getByRole("option")).toHaveLength(2);
  await expectActiveDescendant(page.getByRole("option").first());
});

test("keeps the popup closed when the results arrive too late", async () => {
  await input.click();
  await userEvent.keyboard("harbor");
  await userEvent.tab();
  await expect
    .element(page.getByRole("textbox", { name: "Street" }))
    .toHaveFocus();
  await expect.element(status).toHaveTextContent("3 addresses found");
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
});

test("narrows the last results until the next ones arrive", async () => {
  await input.click();
  await userEvent.keyboard("harbor");
  const options = page.getByRole("option");
  await expect.element(options).toHaveLength(3);
  await userEvent.keyboard(" street");
  await expect.element(options).toHaveLength(2);
  await expect.element(status).toHaveTextContent("Searching…");
  await expect.element(status).toHaveTextContent("2 addresses found");
  // Enter never takes an address that doesn't match the text.
  await input.fill("harbor");
  await expect.element(options).toHaveLength(3);
  await userEvent.keyboard(" lane{Enter}");
  await expect
    .element(page.getByRole("textbox", { name: "Street" }))
    .toHaveValue("4 Harbor Lane");
});

test("keeps a result while a person goes on to its city", async () => {
  await input.click();
  await userEvent.keyboard("4 harbor lane");
  await expect.element(status).toHaveTextContent("1 address found");
  await userEvent.keyboard(" fern");
  await expect.element(status).toHaveTextContent("Searching…");
  // The popup would close in the frames after the status.
  await flushFrames();
  expect(page.getByRole("option").elements()).toHaveLength(1);
  await expect.element(input).toHaveAttribute("aria-expanded", "true");
  await expect.element(status).toHaveTextContent("1 address found");
});

test("tells when no address matches", async () => {
  await input.click();
  await userEvent.keyboard("zzz");
  await expect.element(status).toHaveTextContent("No addresses found");
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
});
