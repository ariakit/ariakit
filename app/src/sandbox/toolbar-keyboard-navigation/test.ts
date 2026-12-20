import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

// examples/toolbar/test.ts
test("moves through toolbar items with keyboard commands", async () => {
  const toolbar = page.getByRole("toolbar", { name: "Basic formatting" });
  const undo = toolbar.getByRole("button", { name: "Undo" });
  const bold = toolbar.getByRole("button", { name: "Bold" });
  const underline = toolbar.getByRole("button", { name: "Underline" });

  undo.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(bold).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(underline).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(undo).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(undo).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/3232
// examples/toolbar-active-id-disabled/test.ts
test("enters a toolbar whose active item is disabled", async () => {
  const toolbar = page.getByRole("toolbar", { name: "Disabled active item" });
  const italic = toolbar.getByRole("button", { name: "Italic" });

  page
    .getByRole("button", { name: "Before disabled active item" })
    .element()
    .focus();
  await userEvent.tab();
  await expect.element(italic).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "After disabled active item" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(italic).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/4129
// examples/toolbar-active-id-stale/test.ts
test("recovers when the active toolbar item is removed", async () => {
  const toolbar = page.getByRole("toolbar", { name: "Stale active item" });
  const bold = toolbar.getByRole("button", { name: "Bold" });
  const italic = toolbar.getByRole("button", { name: "Italic" });
  const underline = toolbar.getByRole("button", { name: "Underline" });

  bold.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(italic).toHaveFocus();
  await page.getByRole("button", { name: "Toggle italic" }).click();
  await userEvent.tab({ shift: true });
  await expect.element(underline).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(bold).toHaveFocus();
});

// examples/toolbar-select/test.ts
test("composes a ComboboxSelect with toolbar navigation", async () => {
  const toolbar = page.getByRole("toolbar", {
    name: "Selectable text formatting",
  });
  const bold = toolbar.getByRole("button", { name: "Bold" });
  const underline = toolbar.getByRole("button", { name: "Underline" });
  const select = toolbar.getByRole("combobox", { name: "Text alignment" });

  bold.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(select).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(
    page.getByRole("option", { name: "Align Left" }),
  );
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toHaveTextContent("Align Center");
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(underline).toHaveFocus();
});
