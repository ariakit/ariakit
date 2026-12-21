import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

for (const trigger of ["click", "Enter", "Space"] as const) {
  test(`toggles a lazy popover with ${trigger}`, async () => {
    const dialog = page.getByRole("dialog", { name: "Team meeting" });

    const disclosure = page.getByRole("button", { name: "Accept invite" });
    if (trigger === "click") {
      await disclosure.click();
    } else if (trigger === "Enter") {
      disclosure.element().focus();
      await userEvent.keyboard("{Enter}");
    } else {
      disclosure.element().focus();
      await userEvent.keyboard(" ");
    }
    await expect.element(dialog).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Accept" }))
      .toHaveFocus();
    await userEvent.tab({ shift: true });
    if (trigger === "click") {
      await disclosure.click();
    } else if (trigger === "Space") {
      disclosure.element().focus();
      await userEvent.keyboard(" ");
    } else {
      disclosure.element().focus();
      await userEvent.keyboard("{Enter}");
    }
    await expect.element(dialog).not.toBeInTheDocument();
  });
}

test("hides a lazy popover with Escape from disclosure", async () => {
  await page.getByRole("button", { name: "Accept invite" }).click();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Team meeting" }))
    .not.toBeInTheDocument();
});

test("hides a lazy popover with Escape from content", async () => {
  const disclosure = page.getByRole("button", { name: "Accept invite" });
  await disclosure.click();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Team meeting" }))
    .not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});
