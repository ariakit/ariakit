import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { trackFirstFrameProgress } from "#app/test-utils/browser/popover.ts";

test("counts the tasks that match the filters", async () => {
  await page.getByRole("button", { name: "Filter tasks" }).click();
  const dialog = page.getByRole("dialog", { name: "Filters" });
  const status = dialog.getByRole("group", { name: "Status" });
  const assignee = dialog.getByRole("group", { name: "Assignee" });
  const apply = dialog.getByRole("button", { name: /^Show \d+ tasks?$/ });
  await expect.element(apply).toHaveTextContent("Show 8 tasks");
  await expect.element(dialog.getByRole("status")).toHaveTextContent("8 tasks");
  // Chips of one filter add up, and the filters narrow each other.
  await assignee.getByText("Me").click();
  await expect.element(apply).toHaveTextContent("Show 2 tasks");
  await assignee.getByText("Unassigned").click();
  await expect.element(apply).toHaveTextContent("Show 4 tasks");
  await assignee.getByText("Unassigned").click();
  await status.getByText("To do").click();
  await expect.element(apply).toHaveTextContent("Show 1 task");
  await expect.element(dialog.getByRole("status")).toHaveTextContent("1 task");
});

test("keeps everything in place when a filter changes", async () => {
  await page.getByRole("button", { name: "Filter tasks" }).click();
  const dialog = page.getByRole("dialog", { name: "Filters" });
  const chips = dialog.getByCss("label");
  await expect.element(chips).toHaveLength(19);
  // The sheet slides in, and the boxes are final only after that.
  await expect.element(dialog).toHaveAttribute("data-enter");
  await expect.poll(() => dialog.element().getAnimations().length).toBe(0);
  const apply = dialog.getByRole("button", { name: /^Show \d+ tasks?$/ });
  const getBoxes = () =>
    [...chips.elements(), apply.element()].map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    });
  const boxes = getBoxes();
  await dialog.getByText("Nadia").click();
  await expect.element(apply).toHaveTextContent("Show 2 tasks");
  expect(getBoxes()).toEqual(boxes);
  // The longest count also fits the button.
  await dialog.getByRole("button", { name: "Reset" }).click();
  await expect.element(apply).toHaveTextContent("Show 12 tasks");
  expect(getBoxes()).toEqual(boxes);
});

test("resets the filters and closes", async () => {
  const disclosure = page.getByRole("button", { name: "Filter tasks" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Filters" });
  const todo = dialog.getByRole("checkbox", { name: "To do" });
  const high = dialog.getByRole("checkbox", { name: "High" });
  await expect.element(todo).toBeChecked();
  await dialog.getByText("High").click();
  await expect.element(high).toBeChecked();
  await dialog.getByRole("button", { name: "Reset" }).click();
  await expect.element(todo).not.toBeChecked();
  await expect.element(high).not.toBeChecked();
  await dialog.getByRole("button", { name: "Show 12 tasks" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

// The sheet sits at the end edge and fills the height, inside its 8px insets.
test("fills the height of the window at its end edge", async () => {
  await page.getByRole("button", { name: "Filter tasks" }).click();
  const dialog = page.getByRole("dialog", { name: "Filters" });
  await expect.element(dialog).toBeVisible();
  await expect
    .poll(() => {
      const box = getBox(dialog);
      return [
        Math.round(box.y),
        Math.round(window.innerHeight - box.bottom),
        Math.round(window.innerWidth - box.right),
      ];
    })
    .toEqual([8, 8, 8]);
});

// The sheet travels its whole width. With a slow start, it feels late, and with
// a third of the way in the first frame, it seems to jump.
test("starts to slide fast without a jump", async () => {
  const dialog = page.getByRole("dialog", { name: "Filters" });
  const [openProgress] = await Promise.all([
    trackFirstFrameProgress(),
    page.getByRole("button", { name: "Filter tasks" }).click(),
  ]);
  expect(openProgress).toBeGreaterThan(0.15);
  expect(openProgress).toBeLessThan(0.3);
  await expect.element(dialog).toHaveAttribute("data-enter");
  await expect.poll(() => dialog.element().getAnimations().length).toBe(0);
  const [closeProgress] = await Promise.all([
    trackFirstFrameProgress(),
    userEvent.keyboard("{Escape}"),
  ]);
  expect(closeProgress).toBeGreaterThan(0.15);
  expect(closeProgress).toBeLessThan(0.3);
});
