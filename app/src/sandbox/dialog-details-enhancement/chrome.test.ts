import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("show on disclosure click", async () => {
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Show modal" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "OK" })).toHaveFocus();
});

test("show on disclosure enter", async () => {
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "OK" })).toHaveFocus();
});

test("show on disclosure space", async () => {
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "OK" })).toHaveFocus();
});

test("focus trap", async () => {
  await page.getByRole("button", { name: "Show modal" }).click();
  const ok = page.getByRole("button", { name: "OK" });
  await expect.element(ok).toHaveFocus();
  // Tab can reach the browser's own controls before returning to the page.
  // https://github.com/ariakit/ariakit/issues/7092#issuecomment-5227754640
  for (const shift of [false, true]) {
    await userEvent.tab({ shift });
    if (document.activeElement === document.body) {
      await userEvent.tab({ shift: !shift });
      // The tester iframe can be another stop on the way back.
      if (document.activeElement === document.body) {
        await userEvent.tab({ shift: !shift });
      }
    }
    await expect.element(ok).toHaveFocus();
  }
  expect(
    page
      .getByRole("button", { name: "Show modal", includeHidden: true })
      .element()
      .closest("[inert]"),
  ).not.toBeNull();
});

test("hide on escape", async () => {
  const button = page.getByRole("button", { name: "Show modal" });

  await button.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("hide on click outside", async () => {
  const button = page.getByRole("button", { name: "Show modal" });

  await button.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.click(document.body);
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(button).not.toHaveFocus();
});

test("hide on dismiss button click", async () => {
  const showModalButton = page.getByRole("button", { name: "Show modal" });

  await showModalButton.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "OK" }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(showModalButton).toHaveFocus();
});

test("hide on dismiss button enter", async () => {
  const button = page.getByRole("button", { name: "Show modal" });

  await button.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("hide on dismiss button space", async () => {
  const button = page.getByRole("button", { name: "Show modal" });

  await button.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.keyboard(" ");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});
