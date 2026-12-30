import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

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
test("renders an item when the list slides into view one pixel at a time", async () => {
  const comment = page.getByText("Comment 1", { exact: true });
  await expect.element(comment).toHaveLength(0);
  page.getByRole("slider", { name: "Photo height" }).element().focus();
  for (let i = 0; i < 8; i += 1) {
    await userEvent.keyboard("{ArrowLeft}");
    // The browser compares positions once per frame, so without this, several
    // pixels could be one move.
    await flushFrames();
  }
  await expect.element(comment).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9063
test("renders an item that a small scroll brings into a box with a thick border", async () => {
  const box = page.getByRole("region", { name: "Photo" });
  const comment = box.getByText("Comment 1", { exact: true });
  await expect.element(comment).toHaveLength(0);
  box.element().scrollTop = 8;
  await expect.element(comment).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9063
test("renders the next item before a move brings it into view", async () => {
  const map = page.getByRole("region", { name: "Map" });
  const overscan = map.getByText("Place 3", { exact: true });
  const next = map.getByText("Place 4", { exact: true });
  await expect.element(overscan).toHaveLength(1);
  await expect.element(overscan).not.toBeInViewport();
  await expect.element(next).toHaveLength(0);
  page.getByRole("slider", { name: "Map height" }).element().focus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(overscan).toBeInViewport();
  await expect.element(next).toHaveLength(1);
  await expect.element(next).not.toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9063
test("renders all items when overscan becomes infinite in a scrolled list", async () => {
  const map = page.getByRole("region", { name: "Map" });
  map.element().scrollTop = 640;
  await expect.element(map.getByText("Place 20")).toBeInViewport();
  await expect.element(map.getByText("Place 10")).toHaveLength(0);
  await page.getByRole("button", { name: "Prepare to print" }).click();
  await expect.element(map.getByRole("listitem")).toHaveLength(50);
});

// https://github.com/ariakit/ariakit/issues/9063
test("does not render on scroll when renderOnScroll is false", async () => {
  const log = page.getByRole("region", { name: "Log" });
  await expect.element(log.getByText("Entry 3")).toBeInViewport();
  // The renderer also renders when the browser first reports that the list is
  // in view. This report changes no item, and it takes a frame.
  await flushFrames(4);
  log.element().scrollTop = 112;
  await expect
    .element(log.getByText("Entry 1", { exact: true }))
    .not.toBeInViewport();
  // The items must not change, so there is no state to wait for. The browser
  // reports the space in view after a frame, and React renders after that.
  await flushFrames(4);
  await expect.element(log.getByText("Entry 6")).toHaveLength(0);
});

// https://github.com/ariakit/ariakit/issues/9063
test("fills the box on a move after a scroll that renders nothing", async () => {
  const log = page.getByRole("region", { name: "Log" });
  const overscan = log.getByText("Entry 4", { exact: true });
  await expect.element(overscan).toHaveLength(1);
  await expect.element(overscan).not.toBeInViewport();
  log.element().scrollTop = 16;
  await expect.element(overscan).toBeInViewport();
  // The browser reports the scroll after a frame. A move before that report
  // would be a part of it.
  await flushFrames(4);
  await expect.element(log.getByText("Entry 5")).toHaveLength(0);
  await page.getByRole("button", { name: "Hide notice" }).click();
  await expect.element(log.getByText("Entry 5")).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/9063
test("fills the box when renderOnScroll turns on after a scroll", async () => {
  const log = page.getByRole("region", { name: "Log" });
  const entry = log.getByText("Entry 6");
  await expect.element(log.getByText("Entry 3")).toBeInViewport();
  // The renderer also renders when the browser first reports that the list is
  // in view, which takes a frame.
  await flushFrames(4);
  log.element().scrollTop = 112;
  // The browser reports the space in view after a frame. The items must not
  // change yet.
  await flushFrames(4);
  await expect.element(entry).toHaveLength(0);
  await page.getByRole("checkbox", { name: "Live" }).click();
  await expect.element(entry).toBeInViewport();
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
