import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/5179
test("lets a child handle Escape before the dialog", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });
  const listbox = page.getByRole("listbox", { name: "Suggestions" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("combobox", { name: "Search" }))
    .toHaveFocus();
  await expect.element(listbox).toBeVisible();

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();

  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

for (const portal of ["Ariakit Portal", "Framework portal"]) {
  test(`lets a ${portal} child handle Escape before the dialog`, async () => {
    const listbox = page.getByRole("listbox", { name: "Suggestions" });

    const dialogName = `${portal} child dialog`;
    await page
      .getByRole("button", { name: `Open ${dialogName.toLowerCase()}` })
      .click();
    const input = page.getByRole("combobox", { name: "Search" });
    await expect
      .element(page.getByRole("dialog", { name: dialogName }))
      .toBeVisible();
    await expect.element(listbox).toBeVisible();

    input.element().focus();
    await expect.element(input).toHaveFocus();
    await expect
      .element(page.getByRole("dialog", { name: dialogName }))
      .toBeVisible();

    input.element().focus();
    await userEvent.keyboard("{Escape}");

    await expect.element(listbox).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("dialog", { name: dialogName }))
      .toBeVisible();

    input.element().focus();
    await userEvent.keyboard("{Escape}");

    await expect
      .element(page.getByRole("dialog", { name: dialogName }))
      .not.toBeInTheDocument();
  });
}

test("lets an ancestor capture handler own Escape", async () => {
  await page.getByRole("button", { name: "Open outer capture dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Outer capture dialog" });
  const input = dialog.getByRole("combobox", { name: "Search" });

  await expect.element(dialog).toBeVisible();
  await expect.element(input).toHaveFocus();
  await expect
    .element(dialog.getByRole("listbox", { name: "Suggestions" }))
    .toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect
    .element(dialog.getByRole("listbox", { name: "Suggestions" }))
    .toBeVisible();
  await expect.element(dialog).toBeVisible();
});

test("lets an ancestor capture handler own Escape outside", async () => {
  const disclosure = page.getByRole("button", {
    name: "Open outer capture outside dialog",
  });
  const dialog = page.getByRole("dialog", {
    name: "Outer capture outside dialog",
  });
  await disclosure.click();
  await expect.element(dialog).toBeVisible();

  disclosure.element().focus();
  await expect.element(disclosure).toHaveFocus();

  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).toBeVisible();
});

test("hides after its own bubble handler stops Escape", async () => {
  const dialog = page.getByRole("dialog", { name: "Own bubble dialog" });

  await page.getByRole("button", { name: "Open own bubble dialog" }).click();
  await expect.element(dialog).toBeVisible();

  await userEvent.keyboard("{Escape}");

  await expect
    .element(page.getByRole("listbox", { name: "Suggestions" }))
    .not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();

  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("hides after its own capture handler stops Escape", async () => {
  const dialog = page.getByRole("dialog", { name: "Own capture dialog" });

  await page.getByRole("button", { name: "Open own capture dialog" }).click();
  const input = page.getByRole("combobox", { name: "Search" });
  await expect.element(dialog).toBeVisible();
  await expect.element(input).toHaveFocus();

  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("stops Escape before a third-party dialog bubble handler", async () => {
  const thirdPartyDialog = page.getByRole("dialog", {
    name: "Third-party dialog",
  });
  const nestedAriakitDialog = page.getByRole("dialog", {
    name: "Nested Ariakit dialog",
  });

  await page.getByRole("button", { name: "Open third-party dialog" }).click();
  await page
    .getByRole("button", { name: "Open nested ariakit dialog" })
    .click();
  await expect.element(thirdPartyDialog).toBeVisible();
  await expect.element(nestedAriakitDialog).toBeVisible();

  page
    .getByRole("button", { name: "Inside nested ariakit dialog" })
    .element()
    .focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(nestedAriakitDialog).not.toBeInTheDocument();
  await expect.element(thirdPartyDialog).toBeVisible();
});

test("can stop Escape before a third-party dialog capture handler", async () => {
  const captureThirdPartyDialog = page.getByRole("dialog", {
    name: "Capture third-party dialog",
  });
  const shieldedAriakitDialog = page.getByRole("dialog", {
    name: "Shielded Ariakit dialog",
  });

  await page
    .getByRole("button", { name: "Open capture third-party dialog" })
    .click();
  await page
    .getByRole("button", { name: "Open shielded ariakit dialog" })
    .click();
  await expect.element(captureThirdPartyDialog).toBeVisible();
  await expect.element(shieldedAriakitDialog).toBeVisible();

  page
    .getByRole("button", { name: "Inside shielded ariakit dialog" })
    .element()
    .focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(shieldedAriakitDialog).not.toBeInTheDocument();
  await expect.element(captureThirdPartyDialog).toBeVisible();
});

test("calls a rejected hideOnEscape callback once", async () => {
  await page
    .getByRole("button", { name: "Open rejected callback dialog" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Rejected callback dialog" });
  await expect.element(dialog).toBeVisible();

  dialog.getByRole("button", { name: "Callback calls: 0" }).element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog.getByRole("button", { name: "Callback calls: 1" }))
    .toBeVisible();
});

test("calls an accepted hideOnEscape callback once", async () => {
  const disclosure = page.getByRole("button", {
    name: "Open accepted callback dialog",
  });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Accepted callback dialog" });
  await expect.element(dialog).toBeVisible();

  dialog.getByRole("button", { name: "Callback calls: 0" }).element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
  await disclosure.click();
  await expect
    .element(dialog.getByRole("button", { name: "Callback calls: 1" }))
    .toBeVisible();
});

test("accepts default prevention from hideOnEscape", async () => {
  await page
    .getByRole("button", { name: "Open prevented callback dialog" })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Prevented callback dialog",
  });
  await expect.element(dialog).toBeVisible();

  dialog.getByRole("button", { name: "Callback calls: 0" }).element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("hides when hideOnEscape stops Escape from a Framework portal", async () => {
  await page
    .getByRole("button", { name: "Open framework portal callback dialog" })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Framework portal callback dialog",
  });
  const button = page.getByRole("button", { name: "Callback calls: 0" });
  await expect.element(dialog).toBeVisible();

  button.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("closes on an unclaimed Escape outside the dialog", async () => {
  const dialog = page.getByRole("dialog", { name: "Outside dialog" });

  const disclosure = page.getByRole("button", { name: "Open outside dialog" });
  await disclosure.click();
  await expect.element(dialog).toBeVisible();

  disclosure.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});
