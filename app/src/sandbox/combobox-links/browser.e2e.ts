import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  const getClickModifier = async (page: Page) => {
    const isMac = await page.evaluate(() =>
      navigator.platform.startsWith("Mac"),
    );
    return isMac ? "Meta" : "Control";
  };

  // Keep the Ariakit.com navigations independent of the external site's
  // response time. The route is on the context so it also covers the new tabs
  // that Firefox loads.
  test.beforeEach(async ({ context }) => {
    await context.route("https://ariakit.com/", (route) =>
      route.fulfill({ body: "" }),
    );
  });

  test("click on link with mouse", async ({ page }) => {
    await page.getByRole("combobox", { name: "Links", exact: true }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await page
      .getByRole("option", { name: "Ariakit.com", exact: true })
      .click();
    await expect(page).toHaveURL(/https:\/\/ariakit\.com/);
  });

  test("click on link with middle button", async ({
    page,
    context,
    browserName,
  }) => {
    await page.getByRole("combobox", { name: "Links", exact: true }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Links", exact: true }),
    ).toHaveValue("");
    if (browserName === "webkit") {
      await page
        .getByRole("option", { name: "Ariakit.com", exact: true })
        .click({ button: "middle" });
      await expect(page).toHaveURL(/https:\/\/ariakit\.com/);
    } else {
      const [newPage] = await Promise.all([
        context.waitForEvent("page"),
        page
          .getByRole("option", { name: "Ariakit.com", exact: true })
          .click({ button: "middle" }),
      ]);
      await expect(page.getByRole("listbox")).toBeVisible();
      await expect(
        page.getByRole("combobox", { name: "Links", exact: true }),
      ).toHaveValue("");
      await expect(newPage).toHaveURL(/https:\/\/ariakit\.com/);
    }
  });

  test("click on link with cmd/ctrl", async ({ page, context }) => {
    await page.getByRole("combobox", { name: "Links", exact: true }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
    const modifier = await getClickModifier(page);
    const [newPage] = await Promise.all([
      context.waitForEvent("page"),
      page
        .getByRole("option", { name: "Ariakit.com", exact: true })
        .click({ modifiers: [modifier] }),
    ]);
    await expect(page.getByRole("listbox")).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Links", exact: true }),
    ).toHaveValue("");
    await expect(newPage).toHaveURL(/https:\/\/ariakit\.com/);
  });

  test("click on link with cmd/ctrl + enter", async ({
    page,
    context,
    browserName,
  }) => {
    // Chrome and Firefox can take a while to materialize the modifier+Enter tab
    // under CI load.
    test.slow();
    const combobox = page.getByRole("combobox", { name: "Links", exact: true });
    await combobox.click();
    await expect(page.getByRole("listbox")).toBeVisible();
    const modifier = await getClickModifier(page);
    await page.mouse.move(0, 0);
    await expect(combobox).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(
      page.getByRole("option", { name: "Ariakit.com", exact: true }),
    ).toHaveAttribute("data-active-item");
    if (browserName === "webkit") {
      // Safari doesn't support Cmd+Enter to open a link in a new tab
      // programmatically, so the link navigates this page. WebKit commits that
      // navigation in another process, and a key press whose keyup the old page
      // hasn't handled by then never resolves. Hold the response until the key
      // press resolves.
      const { promise: pressed, resolve: release } =
        Promise.withResolvers<void>();
      await page.route("https://ariakit.com/", async (route) => {
        await pressed;
        await route.fulfill({ body: "" });
      });
      await page.keyboard.press(`${modifier}+Enter`);
      release();
      await expect(page).toHaveURL(/https:\/\/ariakit\.com/);
    } else {
      // Keep the page-event deadline inside the 90-second slow-test budget so a
      // missing tab names the event instead of timing out the whole test.
      const newPagePromise = context.waitForEvent("page", {
        timeout: 60_000,
      });
      await page.keyboard.down(modifier);
      try {
        await combobox.press("Enter");
      } finally {
        await page.keyboard.up(modifier);
      }
      const newPage = await newPagePromise;
      await expect(page.getByRole("listbox")).toBeVisible();
      await expect(
        page.getByRole("combobox", { name: "Links", exact: true }),
      ).toHaveValue("");
      await expect(newPage).toHaveURL(/https:\/\/ariakit\.com/);
    }
  });

  test("click on target blank link", async ({ page, context }) => {
    // Keep popup creation independent of the external site's availability.
    await context.route(
      "https://bsky.app/profile/ariakit.com",
      (route) => route.fulfill({ body: "" }),
      { times: 1 },
    );
    await page.getByRole("combobox", { name: "Links", exact: true }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Links", exact: true }),
    ).toHaveValue("");
    const [newPage] = await Promise.all([
      context.waitForEvent("page"),
      page
        .getByRole("option", { name: "Bluesky Opens in New Tab", exact: true })
        .click(),
    ]);
    await expect(page.getByRole("listbox")).not.toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Links", exact: true }),
    ).toHaveValue("");
    await expect(newPage).toHaveURL("https://bsky.app/profile/ariakit.com");
  });

  test("https://github.com/ariakit/ariakit/issues/2056", async ({ page }) => {
    await page.getByRole("combobox", { name: "Links", exact: true }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
    // Hover here is important to reproduce the issue.
    await page
      .getByRole("option", { name: "Ariakit.com", exact: true })
      .hover();
    // Position the page so that the link is not fully visible.
    await page.evaluate(() => window.scrollTo({ top: 440 }));
    await page
      .getByRole("option", { name: "Ariakit.com", exact: true })
      .click();
    await expect(page).toHaveURL(/https:\/\/ariakit\.com/);
  });
});
