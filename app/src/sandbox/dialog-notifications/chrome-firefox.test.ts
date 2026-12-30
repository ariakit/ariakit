import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function getButton(name: string) {
  return page.getByRole("button", { name });
}

function getDialog(name: string) {
  return page.getByRole("dialog", { name });
}

function getNotifications() {
  return page.getByRole("alert").filter({ hasText: "Hello!" });
}

test("show notification", async () => {
  await expect.element(getNotifications()).toHaveLength(0);
  await getButton("Say Hello").click();
  await expect.element(getNotifications()).toHaveLength(1);
  await getButton("Say Hello").click();
  await expect.element(getNotifications()).toHaveLength(2);
});

test("show notification with modal", async () => {
  await expect.element(getNotifications()).toHaveLength(0);
  await getButton("Say Hello").click();
  await expect.element(getNotifications()).toHaveLength(1);
  await getButton("Show modal").click();
  const dialog = getDialog("Notification");
  await expect.element(dialog).toBeVisible();
  await expect.element(getNotifications()).toHaveLength(1);
  await expect
    .element(dialog.getByRole("button", { name: "Say Hello" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(getButton("close")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(getNotifications()).toHaveLength(0);
  await expect.element(getButton("close")).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(getButton("Show modal")).toHaveFocus();
});
