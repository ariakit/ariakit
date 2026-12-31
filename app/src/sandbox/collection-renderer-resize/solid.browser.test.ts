import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";

test("fills the inbox after rows shrink and after clearing a filter", async () => {
  const inbox = page.getByRole("region", { name: "Inbox" });
  const rows = inbox.getByRole("listitem");
  const filter = page.getByRole("button", { name: "Toggle unread only" });
  await expect.element(rows).toHaveLength(3);
  await expect.element(inbox.getByRole("list")).toHaveStyle("height: 40000px");

  const first = rows.first().element();
  await page.getByRole("button", { name: "Compact rows" }).click();
  await expect.element(rows).toHaveLength(6);
  await expect.element(inbox.getByRole("list")).toHaveStyle("height: 20000px");
  expect(rows.first().element()).toBe(first);
  await expect.element(rows.last()).toHaveTextContent("Message 6");
  await filter.click();
  await expect.element(rows).toHaveLength(1);
  await expect.element(rows.first()).toHaveTextContent("Message 1000");

  // The final list can hide a brief mount of all 1,000 rows.
  const restored = new Set<string>();
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof Element && node.matches('[role="listitem"]')) {
          restored.add(node.id);
        }
      }
    }
  });
  observer.observe(inbox.element(), { childList: true, subtree: true });
  onTestFinished(() => observer.disconnect());
  await filter.click();
  await expect.element(rows).toHaveLength(6);
  await expect.element(rows.first()).toHaveTextContent("Message 1");
  await expect.element(rows.last()).toHaveTextContent("Message 6");
  expect(restored.size).toBe(6);
});

test("keeps the current message in view until the reader scrolls", async () => {
  const inbox = page.getByRole("region", { name: "Inbox" });
  const current = inbox.getByRole("listitem").filter({ hasText: "Message 3" });
  const expand = page.getByRole("button", { name: "Expand first message" });
  await expect.element(current).toHaveStyle("top: 80px");
  await expand.click();
  await expect.element(inbox).toHaveProperty("scrollTop", 40);
  await inbox.wheel({ delta: { y: 10 } });
  await expect.poll(() => inbox.element().scrollTop).toBeGreaterThan(40);

  const offset = inbox.element().scrollTop;
  await expand.click();
  await expect.element(current).toHaveStyle("top: 160px");
  await expect.element(inbox).toHaveProperty("scrollTop", offset);
});

test("keeps the last page mounted as the nearest scroll box changes", async () => {
  const book = page.getByRole("region", { name: "Book" });
  const pages = page.getByRole("region", { name: "Pages" });
  const rows = pages.getByRole("listitem");
  const resize = page.getByRole("button", { name: "Resize pages" });
  await expect.element(rows).toHaveLength(5);
  await expect.element(rows.last()).toHaveTextContent("Page 10");

  const last = rows.last().element();
  await resize.click();
  await expect.element(rows).toHaveLength(3);
  pages.element().scrollTop = 100;
  await expect.element(rows.nth(1)).toHaveTextContent("Page 6");
  await resize.click();
  await expect.element(rows).toHaveLength(5);
  await expect.element(rows.nth(1)).toHaveTextContent("Page 2");
  book.element().scrollTop = 80;
  await expect.element(rows.nth(1)).toHaveTextContent("Page 5");
  expect(rows.last().element()).toBe(last);
});

test("nested lists follow the horizontal scroll box without overscan", async () => {
  const days = page.getByRole("region", { name: "Days" });
  const weekend = days.getByRole("list", { name: "weekend" });
  await expect.element(weekend).toHaveStyle("left: 139px");
  await expect.element(days.getByRole("listitem")).toHaveLength(0);
  await page.getByRole("button", { name: "Show days" }).click();
  await expect.element(days).toHaveTextContent("MT");
  days.element().scrollLeft = 139;
  await expect.element(weekend).toHaveTextContent("SS");
});

test("keeps a draft through a reorder and a switch to measured rows", async () => {
  const draft = page.getByRole("textbox", { name: "Draft" });
  const row = page.getByRole("listitem").filter({ has: draft });
  await draft.fill("Buy milk");
  await expect.element(row).toHaveStyle("top: 5px");

  const original = draft.element();
  await page.getByRole("button", { name: "Reorder drafts" }).click();
  const renamed = page.getByRole("textbox", { name: "Follow-up" });
  const moved = page.getByRole("listitem").filter({ has: renamed });
  await expect.element(moved).toHaveTextContent("2");
  await expect.element(moved).toHaveStyle("top: 38px");
  await page.getByRole("button", { name: "Fit drafts" }).click();
  await expect.element(moved).toHaveStyle("top: 48px");
  expect(renamed.element()).toBe(original);
  await expect.element(renamed).toHaveValue("Buy milk");
});
