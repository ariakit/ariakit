import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { flushFrames, withFramework } from "#app/test-utils/preview.ts";

const itemCount = 10000;

async function configure(page: Page, mode: string) {
  await page
    .getByRole("combobox", { name: "Item count", exact: true })
    .selectOption(String(itemCount));
  await page
    .getByRole("combobox", { name: "Layout", exact: true })
    .selectOption(mode);
  await expect(
    page.getByRole("combobox", { name: "Choice", exact: true }),
  ).toHaveText("Item 1");
}

async function expectActiveInView(page: Page, value: string) {
  const option = page.getByRole("option", { name: value, exact: true });
  await expect(option).toHaveAttribute("data-active-item");
  // An estimated offset can show the active item before measurements move it
  // again. Cross the scroll-task frame and the following measurement frame.
  await flushFrames(page);
  await expect(option).toBeInViewport({ ratio: 0.99 });
}

async function open(page: Page, value = "Item 1") {
  await page.getByRole("combobox", { name: "Choice", exact: true }).click();
  await expect(
    page.getByRole("listbox", { name: "Choices", exact: true }),
  ).toBeVisible();
  await expectActiveInView(page, value);
}

withFramework(import.meta.dirname, async ({ test }) => {
  for (const mode of ["fixed", "measured", "grouped"]) {
    test.describe(`${itemCount} items, ${mode}`, () => {
      const setup = async (page: Page) => {
        await configure(page, mode);
        await open(page);
      };

      test("open at a far selected item", async ({ perf }) => {
        const target = `Target ${itemCount * 0.8}`;
        await perf.measure((page) => open(page, target), {
          setup: async (page) => {
            await configure(page, mode);
            await page
              .getByRole("combobox", { name: "Choice", exact: true })
              .focus();
            await page.keyboard.press("t");
            await expect(
              page.getByRole("combobox", { name: "Choice", exact: true }),
            ).toHaveText(target);
          },
        });
      });

      test("move to far items", async ({ perf }) => {
        await perf.measure(
          async (page) => {
            for (let index = 0; index < 6; index += 1) {
              const far = index % 2 === 0;
              await page.keyboard.press(far ? "t" : "Home");
              await expectActiveInView(
                page,
                far ? `Target ${itemCount * 0.8}` : "Item 1",
              );
            }
          },
          { setup },
        );
      });

      test("filter and restore items", async ({ perf }) => {
        await perf.measure(
          async (page) => {
            const input = page.getByRole("combobox", {
              name: "Search items",
              exact: true,
            });
            await input.fill(`Item ${itemCount}`);
            await expect(
              page.getByRole("status", { name: "Matching items", exact: true }),
            ).toHaveText("1");
            await expectActiveInView(page, `Item ${itemCount}`);
            await input.fill("");
            await expect(
              page.getByRole("status", { name: "Matching items", exact: true }),
            ).toHaveText(String(itemCount));
            await expectActiveInView(page, "Item 1");
          },
          {
            setup: async (page) => {
              await page
                .getByRole("checkbox", { name: "Searchable", exact: true })
                .check();
              await setup(page);
              await expect(
                page.getByRole("combobox", {
                  name: "Search items",
                  exact: true,
                }),
              ).toBeFocused();
            },
          },
        );
      });
    });
  }
});
