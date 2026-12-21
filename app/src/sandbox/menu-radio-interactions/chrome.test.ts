import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("default checked menu item", async () => {
  await page.getByRole("button", { name: "Sort" }).click();
  await expect
    .element(page.getByRole("menuitemradio", { name: "Popular" }))
    .toHaveAttribute("aria-checked", "true");
});

test("update checked menu item on click", async () => {
  const radio = page.getByRole("menuitemradio", { name: "Newest" });

  await page.getByRole("button", { name: "Sort" }).click();
  await radio.click();
  await expect.element(radio).toHaveAttribute("aria-checked", "true");
});

test("update checked menu item on enter", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitemradio", { name: "Newest" }))
    .toHaveAttribute("aria-checked", "true");
});

test("update checked menu item on space", async () => {
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("menuitemradio", { name: "Newest" }))
    .toHaveAttribute("aria-checked", "true");
});
