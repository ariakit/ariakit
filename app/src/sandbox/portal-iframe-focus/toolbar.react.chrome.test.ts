import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Firefox ignores the programmatic focus that moves into the iframe here, so
// this check also runs only in Chrome.
// https://github.com/ariakit/ariakit/issues/7963
test("moves focus into the iframe when entering a toolbar container", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Signature pad']"),
  );
  await expect
    .element(frame.getByRole("button", { name: "Clear signature" }))
    .toBeVisible();

  await page.getByRole("button", { name: "Bold" }).click();
  await expect
    .element(page.getByRole("button", { name: "Bold" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("group", { name: "Signature pad" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(frame.getByRole("button", { name: "Clear signature" }))
    .toHaveFocus();
});
