import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("spans the bars across the page and lines up their parts with the sidebar rows", async () => {
  await page.viewport(1600, 900);
  const guides = page
    .getByRole("navigation", { name: "Guides" })
    .getByRole("link", { name: "Installation" });
  const toc = page
    .getByRole("complementary", { name: "On this page" })
    .getByRole("link", { name: "Installation" });
  await expect.element(toc).toBeVisible();
  const banner = getBox(page.getByRole("banner"));
  expect(banner.x).toBe(0);
  expect(banner.width).toBe(1600);
  // An 80rem box centered in the page, with the rows one bar inset inside.
  const start = getBox(guides);
  const end = getBox(toc);
  expect(start.x).toBeCloseTo(171, 0);
  expect(end.x + end.width).toBeCloseTo(1429, 0);
  for (const part of [
    page.getByRole("link", { name: "Acme Docs" }),
    page.getByText("© 2026 Acme, Inc."),
  ]) {
    const box = getBox(part);
    expect(box.x).toBeCloseTo(start.x, 0);
  }
  for (const part of [
    page.getByRole("button", { name: "Dismiss announcement" }),
    page.getByRole("button", { name: "Sign in" }),
    page.getByRole("link", { name: "Back to top" }),
  ]) {
    const box = getBox(part);
    expect(box.x + box.width).toBeCloseTo(end.x + end.width, 0);
  }
});

test("keeps the bar parts on the sidebar rows below the box width", async () => {
  await page.viewport(1100, 800);
  const link = page
    .getByRole("navigation", { name: "Guides" })
    .getByRole("link", { name: "Installation" });
  const tocLink = page
    .getByRole("complementary", { name: "On this page" })
    .getByRole("link", { name: "Installation" });
  await expect.element(link).toBeVisible();
  await expect.element(tocLink).toBeVisible();
  const logo = getBox(page.getByRole("link", { name: "Acme Docs" }));
  const row = getBox(link);
  expect(logo.x).toBeCloseTo(row.x, 0);
  expect(row.x).toBeLessThan(20);
  const tocRow = getBox(tocLink);
  const rowEnd = tocRow.x + tocRow.width;
  expect(rowEnd).toBeGreaterThan(1080);
  for (const part of [
    page.getByRole("button", { name: "Dismiss announcement" }),
    page.getByRole("button", { name: "Sign in" }),
    page.getByRole("link", { name: "Back to top" }),
  ]) {
    const box = getBox(part);
    expect(box.x + box.width).toBeCloseTo(rowEnd, 0);
  }
});

test("scrolls the announcement away and keeps the header at the top", async () => {
  await page.viewport(1280, 500);
  const announcement = page.getByRole("region", { name: "Announcement" });
  const header = page.getByRole("banner");
  const guides = page.getByRole("navigation", { name: "Guides" });
  const configuration = page.getByRole("heading", { name: "Configuration" });
  await expect.element(announcement).toBeVisible();
  const headerHeight = getBox(header).height;
  // At rest, the header starts where the announcement ends.
  expect(getBox(header).y).toBeCloseTo(getBox(announcement).height, 0);
  await guides.getByRole("link", { name: "Configuration" }).click();
  await expect.element(announcement).not.toBeInViewport();
  await expect.poll(() => getBox(header).y).toBeCloseTo(0, 0);
  await expect.poll(() => getBox(guides).y).toBeCloseTo(headerHeight, 0);
  // The target clears the header, without room for the announcement.
  await expect
    .poll(() => getBox(configuration).y - headerHeight)
    .toBeGreaterThanOrEqual(0);
  expect(getBox(configuration).y - headerHeight).toBeLessThan(headerHeight);
});

test("moves the page to the top when the announcement is dismissed", async () => {
  await page.viewport(1280, 500);
  const announcement = page.getByRole("region", { name: "Announcement" });
  const header = page.getByRole("banner");
  await page.getByRole("button", { name: "Dismiss announcement" }).click();
  await expect.element(announcement).not.toBeInTheDocument();
  await expect.poll(() => getBox(header).y).toBeCloseTo(0, 0);
});

test("fits the bars on a 320px page", async () => {
  await page.viewport(320, 640);
  await expect
    .element(page.getByRole("button", { name: "Sign in" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("textbox", { name: "Search the docs" }))
    .not.toBeInTheDocument();
  // The sidebars fold out after the resize, so the width settles later.
  await expect.poll(() => document.documentElement.scrollWidth).toBe(320);
});
