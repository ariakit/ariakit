import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function disclosure() {
  return page.getByRole("button", { name: /^More details/ });
}

test("shows the hovercard after hovering", async () => {
  await page.getByRole("link", { name: "@ariakit.com" }).hover();
  await expect
    .element(page.getByRole("dialog", { name: "Ariakit" }))
    .toBeVisible();
});

test("keeps the disclosure hidden after mouse focus", async () => {
  await page.getByRole("link", { name: "@ariakit.com" }).click();
  await expect.element(disclosure()).toHaveStyle({ height: "1px" });
});

test("shows and focuses the disclosure with the keyboard", async () => {
  await userEvent.tab();
  await expect.element(disclosure()).not.toHaveStyle({ height: "1px" });
  await userEvent.tab();
  await expect.element(disclosure()).toHaveFocus();
});

for (const trigger of ["click", "Enter", "Space"] as const) {
  test(`toggles the hovercard disclosure with ${trigger}`, async () => {
    const dialog = page.getByRole("dialog", { name: "Ariakit" });

    await userEvent.tab();
    await userEvent.tab();
    if (trigger === "click") {
      await disclosure().click();
    } else if (trigger === "Enter") {
      disclosure().element().focus();
      await userEvent.keyboard("{Enter}");
    } else {
      disclosure().element().focus();
      await userEvent.keyboard(" ");
    }
    await expect.element(dialog).toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Follow" }))
      .toHaveFocus();
    await userEvent.tab({ shift: true });
    if (trigger === "click") {
      await disclosure().click();
    } else if (trigger === "Enter") {
      disclosure().element().focus();
      await userEvent.keyboard("{Enter}");
    } else {
      disclosure().element().focus();
      await userEvent.keyboard(" ");
    }
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(disclosure()).toHaveFocus();
  });
}

test("Escape restores focus to the anchor", async () => {
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Ariakit" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("link", { name: "@ariakit.com" }))
    .toHaveFocus();
});

test("hovering after disclosure use does not autofocus the card", async () => {
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{Escape}");
  await anchor.hover();
  await expect
    .element(page.getByRole("dialog", { name: "Ariakit" }))
    .toBeVisible();
  await expect.element(anchor).toHaveFocus();
});

test("hides the disclosure when keyboard focus leaves", async () => {
  await userEvent.tab();
  await expect.element(disclosure()).not.toHaveStyle({ height: "1px" });
  await userEvent.tab();
  await expect.element(disclosure()).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "After profile" }))
    .toHaveFocus();
  await expect.element(disclosure()).toHaveStyle({ height: "1px" });
  await userEvent.tab({ shift: true });
  await expect.element(disclosure()).not.toHaveStyle({ height: "1px" });
  await userEvent.tab({ shift: true });
  await expect.element(disclosure()).not.toHaveStyle({ height: "1px" });
});
