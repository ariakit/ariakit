import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/9063
test("fills the box when the content above the list goes away", async () => {
  const inbox = page.getByRole("region", { name: "Inbox" });
  const lastInView = inbox.getByText("Message 10", { exact: true });
  await expect.element(inbox.getByText("Message 4")).toBeVisible();
  await expect.element(lastInView).toHaveLength(0);
  await page.getByRole("button", { name: "Filters" }).click();
  await expect.element(lastInView).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9063
test("fills the box when content comes in above a scrolled list", async () => {
  const inbox = page.getByRole("region", { name: "Inbox" });
  const filters = page.getByRole("button", { name: "Filters" });
  await filters.click();
  inbox.element().scrollTop = 3200;
  await expect
    .element(inbox.getByText("Message 101", { exact: true }))
    .toBeInViewport();
  const firstInView = inbox.getByText("Message 95", { exact: true });
  await expect.element(firstInView).toHaveLength(0);
  await filters.click();
  await expect.element(firstInView).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9063
test("renders an item when a small move brings only a part of it into view", async () => {
  const files = page.getByRole("region", { name: "Files" });
  const next = files.getByText("File 10", { exact: true });
  await expect.element(files.getByText("File 9")).toBeInViewport();
  await expect.element(next).toHaveLength(0);
  await page.getByRole("button", { name: "Finish upload" }).click();
  await expect.element(next).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9063
test("shows all items when a right-to-left list gets wider", async () => {
  const tags = page.getByRole("list", { name: "Tags" }).getByRole("listitem");
  await expect.element(tags).toHaveLength(2);
  await page.getByRole("button", { name: "Show all 6 tags" }).click();
  await expect.element(tags).toHaveLength(6);
  await expect.element(tags.last()).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9063
test("shows all items when a list makes its right-to-left popup wider", async () => {
  await page.getByRole("combobox", { name: "Size" }).click();
  const sizes = page.getByRole("option");
  await expect.element(sizes).toHaveLength(2);
  await page.getByRole("button", { name: "Show all 6 sizes" }).click();
  await expect.element(sizes).toHaveLength(6);
  // The renderer always keeps the last item, so check the one before it.
  await expect
    .element(page.getByRole("option", { name: "XL", exact: true }))
    .toBeInViewport();
});
