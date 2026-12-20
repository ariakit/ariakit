import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// See https://github.com/ariakit/ariakit/issues/6332
test("panel gains tabindex when switching to a tab without tabbable content", async () => {
  const section = page.getByRole("region", { name: "Link first" });
  await expect
    .element(section.getByRole("tabpanel", { name: "Link" }))
    .not.toHaveAttribute("tabindex");
  await section.getByRole("tab", { name: "Text" }).click();
  await expect
    .element(section.getByRole("tabpanel", { name: "Text" }))
    .toHaveAttribute("tabindex", "0");
  await userEvent.tab();
  await expect
    .element(section.getByRole("tabpanel", { name: "Text" }))
    .toHaveFocus();
});

test("panel drops tabindex when switching to a tab with tabbable content", async () => {
  const section = page.getByRole("region", { name: "Text first" });
  await expect
    .element(section.getByRole("tabpanel", { name: "Text" }))
    .toHaveAttribute("tabindex", "0");
  await section.getByRole("tab", { name: "Link" }).click();
  await expect
    .element(section.getByRole("tabpanel", { name: "Link" }))
    .not.toHaveAttribute("tabindex");
  await userEvent.tab();
  await expect
    .element(section.getByRole("tabpanel", { name: "Link" }))
    .not.toHaveFocus();
  await expect
    .element(section.getByRole("link", { name: "Read the documentation" }))
    .toHaveFocus();
});
