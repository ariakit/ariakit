import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/5238
for (const shadow of [false, true]) {
  const title = shadow
    ? "keeps initially open sibling dialogs interactive in a shadow root"
    : "keeps the frontmost initially open sibling dialog interactive";
  test(title, async () => {
    if (shadow) {
      await page
        .getByRole("button", { name: "Render dialogs in shadow root" })
        .click();
    }
    const oranges = page.getByRole("dialog", {
      name: "Oranges",
      includeHidden: true,
    });
    const apples = page.getByRole("dialog", {
      name: "Apples",
      includeHidden: true,
    });
    await expect
      .element(page.getByRole("dialog", { includeHidden: true }))
      .toHaveLength(2);
    await expect.element(oranges).toBeVisible();
    await expect.element(apples).toBeVisible();
    if (shadow) {
      const host = page.getByTestId("dialog-shadow-host").element();
      expect(apples.element().getRootNode()).toBe(host.shadowRoot);
    }
    expect(oranges.element().closest("[inert]")).not.toBeNull();
    expect(apples.element().closest("[inert]")).toBeNull();

    const apple = page.getByRole("button", { name: "Eat apple" });
    if (shadow) {
      // The unstyled dialogs in the shadow root have a backdrop above them.
      apple.element().focus();
      await userEvent.keyboard("{Enter}");
    } else {
      await apple.click();
    }
    await expect
      .element(page.getByRole("status", { name: "Apple count" }))
      .toHaveTextContent("Apples eaten: 1");
    expect(oranges.element().closest("[inert]")).not.toBeNull();
    expect(apples.element().closest("[inert]")).toBeNull();

    await page
      .getByTestId("apples-backdrop")
      .click({ button: "right", position: { x: 1, y: 1 } });
    await expect.element(apples).not.toBeInTheDocument();
    await expect.element(oranges).toBeVisible();
    expect(oranges.element().closest("[inert]")).toBeNull();
    page.getByRole("button", { name: "Eat orange" }).element().focus();
    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("status", { name: "Orange count" }))
      .toHaveTextContent("Oranges eaten: 1");
  });
}
