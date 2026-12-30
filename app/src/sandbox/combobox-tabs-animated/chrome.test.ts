import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox");
const dialog = page.getByRole("dialog", { name: "Pages" });
const examples = page.getByRole("tab", { name: "Examples 31" });

test("selected tab is restored only after the animation ends", async () => {
  await input.click();
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowRight}");
  await expectActiveDescendant(examples);
  await expect.element(examples).toHaveAttribute("data-active-item");
  await expect.element(examples).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Examples 31" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveAttribute("data-active-item");
  const examplesTab = page.getByRole("tab", {
    name: "Examples 31",
    includeHidden: true,
  });
  await expect.element(examplesTab).not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute("aria-activedescendant", examplesTab.element().id);
  await expect.element(examplesTab).not.toHaveAttribute("data-active-item");
  await expect.element(examplesTab).toHaveAttribute("aria-selected", "true");
  // The popover has a 1s exit transition, so polling must allow it to finish.
  await expect
    .element(page.getByRole("dialog", { name: "Pages", includeHidden: true }), {
      timeout: 2000,
    })
    .not.toBeInTheDocument();
  // The first press reopens the popover. Its tabs mount in a deferred render.
  await userEvent.keyboard("{ArrowDown}");
  const components = page.getByRole("tab", { name: "Components 16" });
  await expect.element(components).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(components);
  await expect.element(components).toHaveAttribute("data-active-item");
  await expect.element(components).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Components 16" }))
    .toBeVisible();
});

test("can re-open the dialog with arrow down while the animation is running", async () => {
  await input.click();
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveAttribute("data-active-item");
  // Reopen during the one-second exit transition.
  await expect
    .element(page.getByRole("dialog", { name: "Pages", includeHidden: true }))
    .toHaveAttribute("data-leave");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(dialog).toBeVisible();
  await expect.element(examples).not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute("aria-activedescendant", examples.element().id);
  await expect.element(examples).not.toHaveAttribute("data-active-item");
  await expect.element(examples).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Examples 31" }))
    .toBeVisible();
  // The reopened popup must remain visible past the original one-second exit.
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("tabpanel", { name: "Examples 31" }))
    .toBeVisible();
  await expect.element(examples).not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute("aria-activedescendant", examples.element().id);
  await expect.element(examples).not.toHaveAttribute("data-active-item");
  await expect.element(examples).toHaveAttribute("aria-selected", "true");
});
