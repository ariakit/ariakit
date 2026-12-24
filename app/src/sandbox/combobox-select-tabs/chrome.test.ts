import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const cases = [
  ["Select with Tab", false, false],
  ["Select with Combobox and Tab", true, false],
  ["Select with manual Tab", false, true],
  ["Select with Combobox and manual Tab", true, true],
] as const;

describe.each(cases)("%s", (label, searchable, manual) => {
  test("opens on the selected value and commits another option", async () => {
    const select = page.getByRole("combobox", { name: label });
    await expect.element(select).toMatchTextContent("main");
    await select.click();
    await expectActiveDescendant(page.getByRole("option", { name: "main" }));
    await expect
      .element(page.getByRole("option", { name: "main" }))
      .toHaveAttribute("aria-selected", "true");

    await page.getByRole("option", { name: "leg" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(select).toMatchTextContent("leg");

    select.element().focus();
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "leg" }));
  });

  test("switches tabs with automatic or manual selection", async () => {
    await page.getByRole("combobox", { name: label }).click();
    await expect
      .element(page.getByRole("tab", { name: "Branches" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}");
    await expectActiveDescendant(page.getByRole("tab", { name: "Tags" }));
    await expect
      .element(page.getByRole("tab", { name: "Tags" }))
      .toHaveAttribute("aria-selected", manual ? "false" : "true");
    if (manual) {
      await expect
        .element(page.getByRole("tabpanel", { name: "Tags" }))
        .not.toBeInTheDocument();
      await userEvent.keyboard("{Enter}");
    }
    await expect
      .element(page.getByRole("tab", { name: "Tags" }))
      .toHaveAttribute("aria-selected", "true");
    const panel = page.getByRole("tabpanel", { name: "Tags" });
    await expect.element(panel).toBeInTheDocument();
    await expect
      .element(page.getByRole("tab", { name: "Tags" }))
      .toHaveAttribute("aria-controls", panel.element().id);
    await expect
      .element(page.getByRole("tab", { name: "Branches" }))
      .not.toHaveAttribute("aria-controls");
    await userEvent.keyboard("{ArrowDown}");
    await expectActiveDescendant(page.getByRole("option", { name: "v18.2.0" }));
  });

  test("does not trap focus in the tabbed popover", async () => {
    const target = document.createElement("div");
    target.tabIndex = 0;
    document.body.append(target);

    await page.getByRole("combobox", { name: label }).click();
    await userEvent.keyboard("{ArrowRight}");
    await expectActiveDescendant(page.getByRole("tab", { name: "Tags" }));
    await userEvent.tab();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    target.remove();
  });

  if (searchable) {
    test("filters and creates a custom branch", async () => {
      const select = page.getByRole("combobox", { name: label });
      await select.click();
      await userEvent.keyboard("cus");
      await expectActiveDescendant(
        page.getByRole("option", { name: "fabric-focus-blur" }),
      );
      await expect
        .element(
          page.getByRole("option", { name: "Create branch cus from main" }),
        )
        .toBeInTheDocument();

      await userEvent.keyboard("tom");
      const custom = page.getByRole("option", {
        name: "Create branch custom from main",
      });
      await expectActiveDescendant(custom);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      await expect.element(select).toMatchTextContent("custom");

      await userEvent.keyboard(" ");
      await expectActiveDescendant(
        page.getByRole("option", { name: "custom" }),
      );
      await expect
        .element(page.getByRole("option", { name: "custom" }))
        .toHaveAttribute("aria-selected", "true");
    });
  }
});
