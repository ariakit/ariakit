import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("ignores stale async positioning after a new effect runs", async () => {
  const wrapper = page.getByCss("#popover-stale-position-wrapper");

  await page.getByRole("button", { name: "Start stale update" }).click();
  await expect
    .element(page.getByText("Pending stale update: yes"))
    .toBeVisible();

  await page.getByRole("button", { name: "Move top" }).click();
  await expect
    .element(page.getByText("Pending latest update: yes"))
    .toBeVisible();
  await expect.element(page.getByText("Current placement: top")).toBeVisible();
  // The latest run has applied real top positioning, but is still pending when
  // the stale run below resolves.
  const topTransform = wrapper.element().style.transform;
  expect(topTransform).not.toBe("");

  await page.getByRole("button", { name: "Release stale update" }).click();

  await expect
    .element(page.getByText("Pending stale update: no"))
    .toBeVisible();
  await expect
    .element(page.getByText("Pending latest update: yes"))
    .toBeVisible();
  await expect.element(page.getByText("Current placement: top")).toBeVisible();
  await expect
    .element(page.getByText("Current placement: bottom"))
    .not.toBeInTheDocument();
  await expect.poll(() => wrapper.element().style.transform).toBe(topTransform);

  await page.getByRole("button", { name: "Release latest update" }).click();
  await expect
    .element(page.getByText("Pending latest update: no"))
    .toBeVisible();
  await expect.element(page.getByText("Current placement: top")).toBeVisible();
});
