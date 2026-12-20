import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("adds one history entry for each selected tab", async () => {
  await page.getByRole("tab", { name: "Sent" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Sent" }))
    .toHaveTextContent("You sent two messages today.");
  await page.getByRole("tab", { name: "Drafts" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Drafts" }))
    .toHaveTextContent("One draft waits for your review.");
  await page.getByRole("button", { name: "Back" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Sent" }))
    .toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Inbox" }))
    .toBeVisible();
});

test("moves with the arrow keys and follows the link on Enter", async () => {
  await page.getByRole("tab", { name: "Inbox" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Sent" })).toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Inbox" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Drafts" })).toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Inbox" }))
    .toBeVisible();

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("tabpanel", { name: "Drafts" }))
    .toBeVisible();
  await expect.element(page.getByText("/drafts")).toBeVisible();
  await expect.element(page.getByRole("tab", { name: "Drafts" })).toHaveFocus();
  // The arrow keys added no entries, so one step goes back to the first tab.
  await page.getByRole("button", { name: "Back" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Inbox" }))
    .toBeVisible();
});

test("renders links with the href of each route", async () => {
  await expect
    .element(page.getByRole("tab", { name: "Sent" }))
    .toHaveAttribute("href", "/sent");
});

test("selects the next route on Enter", async () => {
  await page.getByRole("tab", { name: "Inbox" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Sent" })).toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Inbox" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("tabpanel", { name: "Sent" }))
    .toBeVisible();
  await expect.element(page.getByRole("tab", { name: "Sent" })).toHaveFocus();
});
