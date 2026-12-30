import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("the summary follows the message and keeps its own panel", async () => {
  const message = page.getByRole("button", { name: "Message", exact: true });
  const summary = page.getByRole("button", { name: "Summary" });
  const change = page.getByRole("button", { name: "Switch message" });
  const panel = page.getByText("Message summary");
  await expect.element(message).toHaveAttribute("aria-controls", "current");
  await expect.element(panel).not.toBeVisible();
  const original = panel.element();

  await change.click();
  await expect.element(message).toHaveAttribute("aria-expanded", "true");
  await expect.element(summary).toHaveAttribute("aria-controls", "summary");
  await expect.element(summary).toHaveAttribute("aria-expanded", "true");
  await expect.element(panel).toBeVisible();
  expect(panel.element()).toBe(original);

  await page.getByRole("button", { name: "Pin message" }).click();
  await expect.element(message).toHaveAttribute("aria-controls", "pinned");
  await page.getByRole("button", { name: "Close message" }).click();
  await expect.element(panel).not.toBeVisible();
  await summary.click();
  await expect.element(message).toHaveAttribute("aria-expanded", "true");
  await change.click();
  await expect.element(panel).not.toBeVisible();
  await message.click();
  await expect.element(panel).toBeVisible();
});

test.each(["Folders", "Linked folders"])(
  "%s remember which folder was expanded after a switch",
  async (name) => {
    const section = page.getByRole("region", { name, exact: true });
    const change = section.getByRole("button", { name: "Switch folder" });
    const details = section.getByRole("button", { name: "Details" });
    const original = details.element();
    await expect.element(details).toHaveAttribute("aria-expanded", "false");
    await change.click();
    await expect.element(section.getByText("Archive")).toBeVisible();
    await expect.element(details).toHaveAttribute("aria-expanded", "true");
    expect(details.element()).toBe(original);

    await change.click();
    await expect.element(details).toHaveAttribute("aria-expanded", "false");
    await change.click();
    await expect.element(section.getByText("Archive")).toBeVisible();
    await details.click();
    await expect.element(section.getByText("Archive")).not.toBeVisible();
  },
);
