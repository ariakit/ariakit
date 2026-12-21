import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Account" });

test("default value", async () => {
  await expect.element(select).toMatchTextContent(/John Doe/);
});

test("set value on move", async () => {
  await select.click();
  await expectActiveDescendant(page.getByRole("option", { name: /John Doe/ }));
  await userEvent.keyboard("{ArrowUp}");
  await expectActiveDescendant(page.getByRole("option", { name: /Jane Doe/ }));
  await expect.element(select).toMatchTextContent(/Jane Doe/);
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toMatchTextContent(/Jane Doe/);
  await userEvent.keyboard("{Enter}");
  await page.getByRole("option", { name: /Harry Poe/ }).hover();
  await expect.element(select).toMatchTextContent(/Jane Doe/);
  await userEvent.keyboard("{End}");
  await expectActiveDescendant(page.getByRole("option", { name: /Sonia Poe/ }));
  await expect.element(select).toMatchTextContent(/Sonia Poe/);
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent(/Jane Doe/);
});

test("typeahead", async () => {
  await expect.element(select).toMatchTextContent(/John Doe/);
  await userEvent.tab();
  await userEvent.keyboard("jjj");
  await expect.element(select).toMatchTextContent(/Jane Doe/);
  await userEvent.keyboard("{Enter}");
  await expectActiveDescendant(page.getByRole("option", { name: /Jane Doe/ }));
  await userEvent.keyboard("harry");
  await expect.element(select).toMatchTextContent(/Harry Poe/);
});
