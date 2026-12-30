import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("adds one history entry for each selected tab", async () => {
  await page.getByRole("tab", { name: "styles.css" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "styles.css" }))
    .toMatchTextContent("font-size: 2rem;");
  await page.getByRole("tab", { name: "script.js" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "script.js" }))
    .toMatchTextContent("document.links");
  await page.getByRole("button", { name: "Back" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "styles.css" }))
    .toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "index.html" }))
    .toBeVisible();
});

test("moves with the arrow keys and follows the link on Enter", async () => {
  await page.getByRole("tab", { name: "index.html" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "styles.css" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "index.html" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "script.js" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "index.html" }))
    .toBeVisible();

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("tabpanel", { name: "script.js" }))
    .toBeVisible();
  await expect.element(page.getByText("/script")).toBeVisible();
  await expect
    .element(page.getByRole("tab", { name: "script.js" }))
    .toHaveFocus();
  // The arrow keys added no entries, so one step goes back to the first tab.
  await page.getByRole("button", { name: "Back" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "index.html" }))
    .toBeVisible();
});

test("renders links with the href of each route", async () => {
  await expect
    .element(page.getByRole("tab", { name: "styles.css" }))
    .toHaveAttribute("href", "/styles");
});

test("selects the next route on Enter", async () => {
  await page.getByRole("tab", { name: "index.html" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "styles.css" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "index.html" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("tabpanel", { name: "styles.css" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("tab", { name: "styles.css" }))
    .toHaveFocus();
});
