import { gotoAndSettle, withFramework } from "#app/test-utils/preview.ts";

// React's "Maximum update depth exceeded" error. In production builds React
// throws the minified variant that links to https://react.dev/errors/185. See
// https://github.com/ariakit/ariakit/issues/3214.
const updateDepthError =
  /maximum update depth exceeded|react\.dev\/errors\/185/i;

withFramework(import.meta.dirname, async ({ test }) => {
  test("renders many menus without exceeding React's update depth", async ({
    page,
  }) => {
    const depthErrors: string[] = [];
    const collect = (text: string) => {
      if (updateDepthError.test(text)) {
        depthErrors.push(text);
      }
    };
    page.on("console", (message) => {
      if (message.type() === "error") collect(message.text());
    });
    page.on("pageerror", (error) => collect(error.message));

    // The error is thrown while the React island hydrates, so re-navigate with
    // the listeners already attached to capture it from the very first render.
    await gotoAndSettle(page, page.url());

    // The alwaysVisible menu is shown even though its store is closed, so its
    // items must still register. This also confirms the island hydrated.
    const registered = page.getByRole("list", {
      name: "Registered items",
      exact: true,
    });
    await test.expect(registered.getByRole("listitem")).toHaveCount(3);

    // A closed menu still registers and renders its items once it's opened.
    await page
      .getByRole("button", { name: "Row 0 actions", exact: true })
      .click();
    await test
      .expect(page.getByRole("menuitem", { name: "Edit", exact: true }))
      .toBeVisible();

    test.expect(depthErrors).toEqual([]);
  });
});
