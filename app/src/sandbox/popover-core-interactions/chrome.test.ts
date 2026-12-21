import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("toggles provider popover with click, Enter, and Space", async () => {
  const dialog = page.getByRole("dialog", { name: "Team meeting" });

  const disclosure = page.getByRole("button", { name: "Accept invite" });

  await expect.element(dialog).not.toBeInTheDocument();
  await disclosure.click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Accept" }))
    .toHaveFocus();
  await disclosure.click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).toBeVisible();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();

  disclosure.element().focus();
  await userEvent.keyboard(" ");
  await expect.element(dialog).toBeVisible();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard(" ");
  await expect.element(dialog).not.toBeInTheDocument();
});

test("hides provider popover with Escape from disclosure and content", async () => {
  const dialog = page.getByRole("dialog", { name: "Team meeting" });

  const disclosure = page.getByRole("button", { name: "Accept invite" });

  await disclosure.click();
  await userEvent.tab({ shift: true });
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();

  await disclosure.click();
  await expect
    .element(page.getByRole("button", { name: "Accept" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("controlled standalone popover closes through onClose", async () => {
  const dialog = page.getByRole("dialog", { name: "Review meeting" });

  const disclosure = page.getByRole("button", { name: "Review invite" });

  await disclosure.click();
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

for (const trigger of ["click", "Enter", "Space"] as const) {
  test(`toggles controlled standalone popover with ${trigger}`, async () => {
    const dialog = page.getByRole("dialog", { name: "Review meeting" });

    const disclosure = page.getByRole("button", { name: "Review invite" });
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
      .element(page.getByRole("button", { name: "Confirm" }))
      .toHaveFocus();
    await userEvent.tab({ shift: true });
    if (trigger === "click") {
      await disclosure.click();
    } else if (trigger === "Enter") {
      disclosure.element().focus();
      await userEvent.keyboard("{Enter}");
    } else {
      disclosure.element().focus();
      await userEvent.keyboard(" ");
    }
    await expect.element(dialog).not.toBeInTheDocument();
  });
}

test("hides controlled standalone popover with Escape from disclosure", async () => {
  await page.getByRole("button", { name: "Review invite" }).click();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Review meeting" }))
    .not.toBeInTheDocument();
});
