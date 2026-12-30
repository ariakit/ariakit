import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the enabled ends and active folder as nested contents change", async () => {
  const list = page.getByRole("list", { name: "Folders" });
  const rows = list.getByRole("listitem");
  const names = () => rows.elements().map((row) => row.textContent);
  await expect.poll(names).toEqual(["Inbox", "Work/Notes", "Sent"]);
  const sent = rows.last().element();
  await expect.element(rows.last()).toHaveAttribute("aria-posinset", "7");
  await expect.element(rows.last()).toHaveAttribute("aria-setsize", "7");
  await page.getByRole("button", { name: "Open home folder" }).click();
  await expect.poll(names).toEqual(["Inbox", "Home", "Sent"]);
  expect(rows.last().element()).toBe(sent);
  await expect.element(rows.last()).toHaveAttribute("aria-posinset", "11");
  await expect.element(rows.last()).toHaveAttribute("aria-setsize", "11");
});

test("a numeric archive exposes the positions of both persistent rows", async () => {
  await page.getByRole("button", { name: "Show archive" }).click();
  const rows = page
    .getByRole("list", { name: "Folders" })
    .getByRole("listitem");
  await expect.element(rows).toHaveLength(2);
  await expect.element(rows.first()).toHaveAttribute("aria-posinset", "6");
  await expect.element(rows.last()).toHaveAttribute("aria-posinset", "1005");
  await expect.element(rows.last()).toHaveAttribute("aria-setsize", "1005");
});
