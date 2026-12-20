import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

for (const label of [
  "Select unnamed",
  "Select named",
  "Combobox unnamed",
  "Combobox named",
]) {
  // https://github.com/ariakit/ariakit/issues/7346
  test(`${label} keeps popup state when name changes`, async () => {
    await page.getByRole("combobox", { name: label }).click();
    const dialog = page.getByRole("dialog", { name: label });
    await expect.element(dialog).toBeVisible();
    const initialDialog = dialog.element();
    await userEvent.type(
      page.getByRole("textbox", { name: "Note" }),
      "Buy ripe fruit",
    );
    await page.getByRole("button", { name: "Add attachment" }).click();
    await expect
      .element(page.getByRole("status", { name: "Attachments" }))
      .toMatchTextContent("Attachments: 1");

    for (const included of [
      label.endsWith(" unnamed"),
      !label.endsWith(" unnamed"),
    ]) {
      await page.getByRole("checkbox", { name: `Include ${label}` }).click();
      expect(
        page.getByRole("checkbox", { name: `Include ${label}` }).element(),
      ).toHaveProperty("checked", included);
      await expect
        .element(page.getByRole("textbox", { name: "Note" }))
        .toHaveValue("Buy ripe fruit");
      await expect
        .element(page.getByRole("status", { name: "Attachments" }))
        .toMatchTextContent("Attachments: 1");
      expect(dialog.element()).toBe(initialDialog);
      await expect
        .element(page.getByRole("form", { name: label }).getByCss("select"))
        .toHaveLength(included ? 1 : 0);
      await page.getByRole("button", { name: `Submit ${label}` }).click();
      await expect
        .element(page.getByRole("status", { name: `${label} submission` }))
        .toMatchTextContent(included ? "Apple" : "Omitted");
    }
  });
}

for (const label of ["Select named", "Combobox named"]) {
  // Keeps name nonempty, so this passes before the fix too. It distinguishes a
  // rename from the empty/nonempty boundary that caused the remount.
  // https://github.com/ariakit/ariakit/issues/7346
  test(`${label} keeps popup state when name stays nonempty`, async () => {
    await page.getByRole("combobox", { name: label }).click();
    const dialog = page.getByRole("dialog", { name: label });
    await expect.element(dialog).toBeVisible();
    const initialDialog = dialog.element();
    await userEvent.type(
      page.getByRole("textbox", { name: "Note" }),
      "Buy ripe fruit",
    );
    await page.getByRole("button", { name: "Add attachment" }).click();
    await expect
      .element(page.getByRole("form", { name: label }).getByCss("select"))
      .toHaveAttribute("name", "fruit");

    await page.getByRole("button", { name: `Rename ${label}` }).click();
    await expect
      .element(page.getByRole("form", { name: label }).getByCss("select"))
      .toHaveAttribute("name", "produce");
    await expect
      .element(page.getByRole("textbox", { name: "Note" }))
      .toHaveValue("Buy ripe fruit");
    await expect
      .element(page.getByRole("status", { name: "Attachments" }))
      .toMatchTextContent("Attachments: 1");
    expect(dialog.element()).toBe(initialDialog);
    await page.getByRole("button", { name: `Submit ${label}` }).click();
    await expect
      .element(page.getByRole("status", { name: `${label} submission` }))
      .toMatchTextContent("Apple");
  });
}
