import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function backdrop() {
  const dialog = page.getByRole("dialog", {
    name: page.getByRole("dialog", { name: "Save post?" }).length
      ? "Save post?"
      : "Post",
  });
  return page.getByCss(`[data-backdrop="${dialog.element().id}"]`);
}

test("open/hide dialog without filling in the form", async () => {
  const dialog = page.getByRole("dialog", { name: "Post" });

  await page.getByRole("button", { name: "Post" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await page.getByRole("button", { name: "Dismiss popup" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

test("try to hide the dialog with Escape after filling in the form", async () => {
  const postButton = page.getByRole("button", { name: "Post" });
  const mountedPostDialog = page.getByRole("dialog", {
    name: "Post",
    includeHidden: true,
  });
  const saveButton = page.getByRole("button", { name: "Save" });
  const postDialog = page.getByRole("dialog", { name: "Post" });

  await postButton.click();
  await userEvent.keyboard("Hello");
  await userEvent.keyboard("{Escape}");
  await expect.element(mountedPostDialog).toBeVisible();
  await expect
    .poll(() => mountedPostDialog.element().closest("[inert]"))
    .not.toBeNull();
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .toBeVisible();
  await expect.element(saveButton).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .not.toBeInTheDocument();
  await expect.element(postDialog).toBeVisible();
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await expect.element(postDialog).toHaveAttribute("data-enter");
  await userEvent.keyboard("{Escape}");
  await expect.element(mountedPostDialog).toBeVisible();
  await expect
    .poll(() => mountedPostDialog.element().closest("[inert]"))
    .not.toBeNull();
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .toBeVisible();
  await expect.element(saveButton).toHaveFocus();
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .toHaveAttribute("data-enter");
  await userEvent.keyboard("{Enter}");
  await expect.element(postDialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .not.toBeInTheDocument();
  await expect.element(postButton).toHaveFocus();
});

test("try to hide the dialog by clicking outside after filling in the form", async () => {
  const postButton = page.getByRole("button", { name: "Post" });
  const mountedPostDialog = page.getByRole("dialog", {
    name: "Post",
    includeHidden: true,
  });
  const saveButton = page.getByRole("button", { name: "Save" });
  const postDialog = page.getByRole("dialog", { name: "Post" });

  await postButton.click();
  await userEvent.keyboard("Hello");
  await backdrop().click({ position: { x: 8, y: 8 } });
  await expect.element(mountedPostDialog).toBeVisible();
  await expect
    .poll(() => mountedPostDialog.element().closest("[inert]"))
    .not.toBeNull();
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .toBeVisible();
  await expect.element(saveButton).toHaveFocus();
  await backdrop().click({ position: { x: 8, y: 8 } });
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .not.toBeInTheDocument();
  await expect.element(postDialog).toBeVisible();
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await backdrop().click({ position: { x: 8, y: 8 } });
  await expect.element(mountedPostDialog).toBeVisible();
  await expect
    .poll(() => mountedPostDialog.element().closest("[inert]"))
    .not.toBeNull();
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .toBeVisible();
  await expect.element(saveButton).toHaveFocus();
  await saveButton.click();
  await expect.element(postDialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .not.toBeInTheDocument();
  await expect.element(postButton).toHaveFocus();
});

test("try to hide the dialog by clicking on the dismiss button after filling in the form", async () => {
  const postButton = page.getByRole("button", { name: "Post" });
  const mountedPostDialog = page.getByRole("dialog", {
    name: "Post",
    includeHidden: true,
  });

  await postButton.click();
  await userEvent.keyboard("Hello");
  await page.getByRole("button", { name: "Dismiss popup" }).click();
  await expect.element(mountedPostDialog).toBeVisible();
  await expect
    .poll(() => mountedPostDialog.element().closest("[inert]"))
    .not.toBeNull();
  await expect
    .element(page.getByRole("dialog", { name: "Save post?" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Save" }))
    .toHaveFocus();
  await backdrop().click({ position: { x: 8, y: 8 } });
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await page
    .getByRole("dialog", { name: "Post" })
    .getByRole("button", { name: "Post" })
    .click();
  await expect
    .element(page.getByRole("dialog", { name: "Post" }))
    .not.toBeInTheDocument();
  await expect.element(postButton).toHaveFocus();
});
