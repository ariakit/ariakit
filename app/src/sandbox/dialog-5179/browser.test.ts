import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

async function activate(button: Locator) {
  button.element().focus();
  await userEvent.keyboard("{Enter}");
}

for (const phase of ["capture", "bubble"] as const) {
  test(`does not reclaim Escape stopped before the framework's document ${phase} listener`, async () => {
    await page
      .getByRole("button", {
        name: `Show pre-stopped ${phase} document root example`,
      })
      .click();
    const frame = page.frameLocator(
      page.getByCss(
        `iframe[title="Pre-stopped ${phase} document root example"]`,
      ),
    );
    const name = `Document root own ${phase} dialog`;
    const dialog = frame.getByRole("dialog", { name });
    const disclosure = frame.getByRole("button", {
      name: `Open ${name.toLowerCase()}`,
    });
    await activate(disclosure);
    const input = dialog.getByRole("combobox", { name: "Search" });
    await expect.element(dialog).toBeVisible();

    if (phase === "bubble") {
      input.element().focus();
      await userEvent.keyboard("{Escape}");
      await expect
        .element(frame.getByRole("listbox", { name: "Suggestions" }))
        .not.toBeInTheDocument();
    }

    input.element().focus();
    await userEvent.keyboard("{Escape}");

    await expect.element(dialog).toBeVisible();
  });
}

test("respects a child handler delegated to document", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  const openDialog = frame.getByRole("button", {
    name: "Open document root dialog",
  });
  const dialog = frame.getByRole("dialog", { name: "Document root dialog" });
  const input = dialog.getByRole("combobox", { name: "Search" });
  const listbox = dialog.getByRole("listbox", { name: "Suggestions" });

  await activate(openDialog);
  await expect.element(input).toHaveFocus();
  await expect.element(listbox).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("respects a child capture handler delegated to document", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  const openDialog = frame.getByRole("button", {
    name: "Open document root capture dialog",
  });
  const dialog = frame.getByRole("dialog", {
    name: "Document root capture dialog",
  });
  const input = dialog.getByRole("combobox", { name: "Search" });
  const listbox = dialog.getByRole("listbox", { name: "Suggestions" });

  await activate(openDialog);
  await expect.element(input).toHaveFocus();
  await expect.element(listbox).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("respects default prevention delegated to document", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  const dialog = frame.getByRole("dialog", {
    name: "Document root prevented dialog",
  });
  const input = dialog.getByRole("combobox", { name: "Search" });
  const listbox = dialog.getByRole("listbox", { name: "Suggestions" });

  await activate(
    frame.getByRole("button", { name: "Open document root prevented dialog" }),
  );
  await expect.element(input).toHaveFocus();
  await expect.element(listbox).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("hides after its own bubble handler delegated to document", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  const openDialog = frame.getByRole("button", {
    name: "Open document root own bubble dialog",
  });
  const dialog = frame.getByRole("dialog", {
    name: "Document root own bubble dialog",
  });
  const input = dialog.getByRole("combobox", { name: "Search" });
  const listbox = dialog.getByRole("listbox", { name: "Suggestions" });

  await activate(openDialog);
  await expect.element(input).toHaveFocus();
  await expect.element(listbox).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("hides after its own capture handler delegated to document", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  const openDialog = frame.getByRole("button", {
    name: "Open document root own capture dialog",
  });
  const dialog = frame.getByRole("dialog", {
    name: "Document root own capture dialog",
  });
  const input = dialog.getByRole("combobox", { name: "Search" });

  await activate(openDialog);
  await expect.element(input).toHaveFocus();
  await expect.element(dialog).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("hides when hideOnEscape stops Escape in a document root", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  const dialog = frame.getByRole("dialog", {
    name: "Document root callback dialog",
  });
  await activate(
    frame.getByRole("button", { name: "Open document root callback dialog" }),
  );
  await expect.element(dialog).toBeVisible();

  dialog.getByRole("button", { name: "Callback calls: 0" }).element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("closes on global Escape outside a document-root dialog", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  const disclosure = frame.getByRole("button", {
    name: "Open document root global dialog",
  });
  const dialog = frame.getByRole("dialog", {
    name: "Document root global dialog",
  });

  await activate(disclosure);
  await expect.element(dialog).toBeVisible();

  disclosure.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).not.toBeInTheDocument();
});

test("lets an ancestor capture handler own global Escape", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  const disclosure = frame.getByRole("button", {
    name: "Open document root outside dialog",
  });
  const dialog = frame.getByRole("dialog", {
    name: "Document root outside dialog",
  });

  await activate(disclosure);
  await expect.element(dialog).toBeVisible();

  disclosure.element().focus();
  await expect.element(disclosure).toHaveFocus();

  await userEvent.keyboard("{Escape}");

  await expect.element(dialog).toBeVisible();
});

test("lets an ancestor capture handler own Escape in a document root", async () => {
  await page
    .getByRole("button", { name: "Show document root example" })
    .click();
  const frame = page.frameLocator(
    page.getByCss('iframe[title="Document root example"]'),
  );
  await activate(
    frame.getByRole("button", { name: "Open document root outside dialog" }),
  );

  const dialog = frame.getByRole("dialog", {
    name: "Document root outside dialog",
  });
  const input = dialog.getByRole("combobox", { name: "Search" });
  const listbox = dialog.getByRole("listbox", { name: "Suggestions" });

  await expect.element(dialog).toBeVisible();
  await expect.element(input).toHaveFocus();
  await expect.element(listbox).toBeVisible();

  input.element().focus();
  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).toBeVisible();
  await expect.element(dialog).toBeVisible();
});
