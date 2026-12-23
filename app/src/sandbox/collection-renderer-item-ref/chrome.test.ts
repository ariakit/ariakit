import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

function getTask(list: Locator, name: string) {
  return list.getByRole("listitem").filter({ hasText: name });
}

/**
 * Expects the tasks to follow each other with no gap or overlap, which happens
 * only when the renderer knows the current size of each row.
 */
async function expectStacked(list: Locator, names: string[]) {
  await expect
    .poll(() => {
      const boxes = names.map((name) => getBox(getTask(list, name)));
      return boxes.slice(1).map((box, index) => {
        return Math.round(box.top - (boxes[index]?.bottom ?? 0));
      });
    })
    .toEqual(names.slice(1).map(() => 0));
}

// The renderer renders again when it receives the element of an item. An inline
// ref must not get the element again because of that render.
test("renders measured items that also use an inline ref", async () => {
  const third = page.getByText("Message 3", { exact: true });
  await expect.element(third).toBeVisible();

  page.getByRole("region", { name: "Message list" }).element().scrollTop = 1600;
  await expect
    .element(page.getByText("Message 52", { exact: true }))
    .toBeInViewport();

  await page.getByRole("button", { name: "Go to message 3" }).click();
  await expect.element(third).toHaveFocus();
  await expect.element(third).toBeInViewport();
});

// The component that calls the hook also renders again when the renderer
// receives an element, which makes a new inline ref for each item.
// https://github.com/ariakit/ariakit/issues/9023
test("renders measured items that use an inline ref in a component that calls the hook", async () => {
  await page.getByRole("button", { name: "Show notifications" }).click();
  const third = page.getByText("Notification 3", { exact: true });
  await expect.element(third).toBeVisible();

  page
    .getByRole("region", { name: "Notification list" })
    .element().scrollTop = 1600;
  await expect
    .element(page.getByText("Notification 52", { exact: true }))
    .toBeInViewport();

  await page.getByRole("button", { name: "Go to notification 3" }).click();
  await expect.element(third).toHaveFocus();
  await expect.element(third).toBeInViewport();
});

// The Home list uses `CollectionRenderer` and the Work list uses the hook.
// https://github.com/ariakit/ariakit/issues/9023
test.each(["Home", "Work"])(
  "measures a row that got the id of another row in the %s list",
  async (name) => {
    const list = page.getByRole("region", { name });
    await list.getByRole("button", { name: "Show tasks" }).click();
    await expectStacked(list, ["Task 3", "Task 2", "Task 1"]);

    await list.getByRole("button", { name: "Add task" }).click();
    const tasks = ["Task 4", "Task 3", "Task 2", "Task 1"];
    await expectStacked(list, tasks);

    // Expanding a row resizes it without a render, so only the observer of the
    // renderer can measure it.
    for (const task of tasks) {
      await getTask(list, task).getByText(task, { exact: true }).click();
      await expect
        .element(getTask(list, task).getByText("Details"))
        .toBeVisible();
      await expectStacked(list, tasks);
    }
  },
);

test.each(["Home", "Work"])(
  "measures a new element that keeps the id of its row in the %s list",
  async (name) => {
    const list = page.getByRole("region", { name });
    await list.getByRole("button", { name: "Show tasks" }).click();
    const tasks = ["Task 3", "Task 2", "Task 1"];
    await expectStacked(list, tasks);
    const { height } = getBox(getTask(list, "Task 1"));

    await list.getByRole("button", { name: "Use large rows" }).click();
    await expect
      .poll(() => getBox(getTask(list, "Task 1")).height)
      .toBeGreaterThan(height);
    await expectStacked(list, tasks);

    await getTask(list, "Task 3").getByText("Task 3", { exact: true }).click();
    await expect
      .element(getTask(list, "Task 3").getByText("Details"))
      .toBeVisible();
    await expectStacked(list, tasks);
  },
);

test.each(["Home", "Work"])(
  "measures a row that changes only its padding in the %s list",
  async (name) => {
    const list = page.getByRole("region", { name });
    await list.getByRole("button", { name: "Show tasks" }).click();
    const tasks = ["Task 3", "Task 2", "Task 1"];
    await expectStacked(list, tasks);
    const { height } = getBox(getTask(list, "Task 1"));

    await list.getByRole("button", { name: "Add padding" }).click();
    await expect
      .poll(() => getBox(getTask(list, "Task 1")).height)
      .toBeGreaterThan(height);
    await expectStacked(list, tasks);
  },
);
