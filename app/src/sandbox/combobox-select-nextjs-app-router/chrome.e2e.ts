import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function getNewTabModifier(page: Page) {
  const isMac = await page.evaluate(() => navigator.platform.startsWith("Mac"));
  return isMac ? "Meta" : "Control";
}

/**
 * Runs an action that opens a new tab and foregrounds the new page so Chrome
 * doesn't defer Next.js hydration.
 */
async function openNewTab(page: Page, action: () => Promise<void>) {
  // Keep the page-event deadline inside the 90-second slow-test budget so a
  // missing tab is reported directly instead of timing out the whole test.
  const [newPage] = await Promise.all([
    page.context().waitForEvent("page", { timeout: 60_000 }),
    action(),
  ]);
  await newPage.bringToFront();
  return newPage;
}

function hasSearchParam(name: string, value: string | string[]) {
  return (url: URL) => {
    const values = Array.isArray(value) ? value : [value];
    const actualValues = url.searchParams.getAll(name);
    if (actualValues.length !== values.length) return false;
    return values.every((item) => actualValues.includes(item));
  };
}

function getNextjsUrl(pageUrl: string, path: string) {
  return new URL(path, pageUrl).href;
}

withFramework(import.meta.dirname, async ({ id, test }) => {
  test("uses the default filters", async ({ page }) => {
    await test
      .expect(page.getByRole("combobox", { name: "Language", exact: true }))
      .toHaveText("English");
    await test
      .expect(page.getByRole("combobox", { name: "Status", exact: true }))
      .toHaveText("Any");
  });

  test("selects a language with the mouse and keyboard", async ({ page }) => {
    await page.getByRole("combobox", { name: "Language", exact: true }).click();
    await page.getByRole("option", { name: "French", exact: true }).click();
    await page.waitForURL(hasSearchParam("lang", "fr"));
    await test
      .expect(page.getByRole("combobox", { name: "Language", exact: true }))
      .toHaveText("French");

    await page.getByRole("combobox", { name: "Language", exact: true }).click();
    await page.keyboard.press("PageDown");
    await test
      .expect(page.getByRole("option", { name: "German", exact: true }))
      .toHaveAttribute("data-active-item");
    await page.keyboard.press("Space");
    await page.waitForURL(hasSearchParam("lang", "de"));
    await test
      .expect(page.getByRole("combobox", { name: "Language", exact: true }))
      .toHaveText("German");
  });

  test("reads filters from the URL and browser history", async ({ page }) => {
    await page.goto(getNextjsUrl(page.url(), `/${id}?lang=fr`));
    await test
      .expect(page.getByRole("combobox", { name: "Language", exact: true }))
      .toHaveText("French");
    await page.getByRole("combobox", { name: "Language", exact: true }).click();
    await page.getByRole("option", { name: "German", exact: true }).click();
    await page.waitForURL(hasSearchParam("lang", "de"));
    await page.goBack();
    await page.waitForURL(hasSearchParam("lang", "fr"));
    await test
      .expect(page.getByRole("combobox", { name: "Language", exact: true }))
      .toHaveText("French");
    await page.goForward();
    await test
      .expect(page.getByRole("combobox", { name: "Language", exact: true }))
      .toHaveText("German");
  });

  test("opens a single-value option in a new tab", async ({ page }) => {
    // Opening a new tab may cold-start the preview worker under CI load.
    test.slow();
    const language = page.getByRole("combobox", {
      name: "Language",
      exact: true,
    });
    await language.click();
    const modifier = await getNewTabModifier(page);
    const newPage = await openNewTab(page, () =>
      page
        .getByRole("option", { name: "French", exact: true })
        .click({ modifiers: [modifier] }),
    );

    await newPage.waitForURL(hasSearchParam("lang", "fr"));
    const newLanguage = newPage.getByRole("combobox", {
      name: "Language",
      exact: true,
    });
    await newLanguage.filter({ hasText: "French" }).waitFor();
    await test.expect(newLanguage).toHaveText("French");
    await test
      .expect(page.getByRole("combobox", { name: "Language", exact: true }))
      .toHaveText("English");
  });

  test("selects multiple statuses", async ({ page }) => {
    await page.getByRole("combobox", { name: "Status", exact: true }).click();
    await page.getByRole("option", { name: "Published", exact: true }).click();
    await page.waitForURL(hasSearchParam("status", "published"));
    await test
      .expect(page.getByRole("combobox", { name: "Status", exact: true }))
      .toHaveText("Published");

    await page.getByRole("option", { name: "Draft", exact: true }).click();
    await page.waitForURL(hasSearchParam("status", ["draft", "published"]));
    await test
      .expect(page.getByRole("combobox", { name: "Status", exact: true }))
      .toHaveText("2 selected");

    await page.getByRole("option", { name: "Archived", exact: true }).click();
    await page.waitForURL(
      hasSearchParam("status", ["draft", "published", "archived"]),
    );
    await test
      .expect(page.getByRole("combobox", { name: "Status", exact: true }))
      .toHaveText("3 selected");

    await page.getByRole("option", { name: "Published", exact: true }).click();
    await page.waitForURL(hasSearchParam("status", ["draft", "archived"]));
    await page.reload();
    await test
      .expect(page.getByRole("combobox", { name: "Status", exact: true }))
      .toHaveText("2 selected");
  });

  test("opens a multi-value option in a new tab", async ({ page }) => {
    // Opening a new tab may cold-start the preview worker under CI load.
    test.slow();
    const modifier = await getNewTabModifier(page);
    const status = page.getByRole("combobox", { name: "Status", exact: true });
    await status.click();
    await test.expect(status).toHaveAttribute("aria-expanded", "true");
    await page.mouse.move(0, 0);
    await page.keyboard.press("d");
    await page.keyboard.press("Enter");
    await page.waitForURL(hasSearchParam("status", "draft"));
    await test.expect(status).toHaveText("Draft");
    await test.expect(status).toHaveAttribute("aria-expanded", "true");
    await test.expect(status).toBeFocused();
    await page.keyboard.press("PageDown");
    await test
      .expect(page.getByRole("option", { name: "Archived", exact: true }))
      .toHaveAttribute("data-active-item");
    await test.expect(status).toBeFocused();

    const newPage = await openNewTab(page, async () => {
      await page.keyboard.down(modifier);
      try {
        await status.press("Enter");
      } finally {
        await page.keyboard.up(modifier);
      }
    });

    await newPage.waitForURL(hasSearchParam("status", ["draft", "archived"]));
    const newStatus = newPage.getByRole("combobox", {
      name: "Status",
      exact: true,
    });
    await newStatus.filter({ hasText: "2 selected" }).waitFor();
    await test.expect(newStatus).toHaveText("2 selected");
  });

  test("hydrates language and multiple statuses from the URL", async ({
    page,
  }) => {
    await page.goto(
      getNextjsUrl(page.url(), `/${id}?lang=fr&status=published&status=draft`),
    );
    await test
      .expect(page.getByRole("combobox", { name: "Language", exact: true }))
      .toHaveText("French");
    await test
      .expect(page.getByRole("combobox", { name: "Status", exact: true }))
      .toHaveText("2 selected");
    await page.getByRole("combobox", { name: "Status", exact: true }).click();
    await test
      .expect(page.getByRole("option", { name: "Draft", exact: true }))
      .toHaveAttribute("aria-selected", "true");
    await test
      .expect(page.getByRole("option", { name: "Published", exact: true }))
      .toHaveAttribute("aria-selected", "true");
    await test
      .expect(page.getByRole("option", { name: "Archived", exact: true }))
      .toHaveAttribute("aria-selected", "false");
  });
});
