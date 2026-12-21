import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { flushFrames, withFramework } from "#app/test-utils/preview.ts";

async function configure(page: Page, count: number) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page
    .getByRole("combobox", { name: "Item count", exact: true })
    .selectOption(String(count));
}

async function mount(page: Page) {
  await page
    .getByRole("button", { name: "Mount collection", exact: true })
    .click();
  await expect(
    page.getByRole("listitem", { name: "Item 6", exact: true }),
  ).toBeInViewport({
    ratio: 0.99,
  });
}

async function scrollWindow(page: Page, far: boolean) {
  await page
    .getByRole("region", { name: "Measured viewport", exact: true })
    .evaluate((element, distant) => {
      element.scrollTop = distant ? element.scrollHeight * 0.8 : 0;
    }, far);
  await expect(
    page.getByRole("listitem", { name: "Item 1", exact: true }),
  ).toHaveCount(far ? 0 : 1);
  // The scroll task renders a new window, then ResizeObserver measures its
  // rows. Check visibility after those frames, including any new estimates.
  await flushFrames(page);
  await expect(page.getByRole("listitem").nth(2)).toBeInViewport({
    ratio: 0.99,
  });
}

withFramework(import.meta.dirname, async ({ test }) => {
  for (const count of [1000, 10000]) {
    test.describe(`${count} items`, () => {
      const setup = async (page: Page) => {
        await configure(page, count);
        await mount(page);
      };

      test("mount measured items", async ({ perf }) => {
        await perf.measure(mount, {
          setup: (page) => configure(page, count),
        });
      });

      test("scroll measured items", async ({ perf }) => {
        await perf.measure(
          async (page) => {
            for (let index = 0; index < 10; index += 1) {
              await scrollWindow(page, index % 2 === 0);
            }
          },
          { setup },
        );
      });

      test("resize the viewport", async ({ perf }) => {
        await perf.measure(
          async (page) => {
            for (let index = 0; index < 10; index += 1) {
              const large = index % 2 === 0;
              await page
                .getByRole("checkbox", { name: "Larger viewport", exact: true })
                .setChecked(large);
              const item = page.getByRole("listitem", {
                name: "Item 12",
                exact: true,
              });
              if (large) {
                await expect(item).toBeInViewport({ ratio: 0.99 });
              } else {
                await expect(item).toHaveCount(0);
              }
            }
          },
          { setup },
        );
      });

      test("resize measured items", async ({ perf }) => {
        await perf.measure(
          async (page) => {
            const item = page.getByRole("listitem", {
              name: "Item 2",
              exact: true,
            });
            for (let index = 0; index < 10; index += 1) {
              const large = index % 2 === 0;
              const top = await item.evaluate((element) => element.style.top);
              await page
                .getByRole("checkbox", { name: "Taller items", exact: true })
                .setChecked(large);
              // The second row's offset changes only after the renderer has
              // measured the first row's new height and committed new
              // positions.
              await expect
                .poll(() => item.evaluate((element) => element.style.top))
                .not.toBe(top);
            }
          },
          { setup },
        );
      });
    });
  }
});
