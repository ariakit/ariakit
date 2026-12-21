import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import { withFramework } from "#app/test-utils/preview.ts";

const retrySvg =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><rect width='40' height='40' fill='green'/></svg>";

withFramework(import.meta.dirname, async ({ test }) => {
  // The photos are in the server HTML and usually load before the page
  // hydrates, so no load event reaches the image.
  test("hides the fallback once the photo loads, in any order", async ({
    page,
  }) => {
    const box = page.getByRole("article", { name: "Photo", exact: true });
    for (const [name, initials] of [
      ["Maya Rivera", "MR"],
      // The fallback comes before the image.
      ["Acme", "A"],
    ] as const) {
      const avatar = box.getByRole("img", { name, exact: true });
      // The photo is decorative, so it has no role to query.
      await test.expect(avatar.locator("img")).toHaveAttribute("data-loaded");
      await test
        .expect(avatar.getByText(initials, { exact: true }))
        .toBeHidden();
    }
  });

  test("shows the fallback while the photo loads", async ({ page }) => {
    const { promise: held, resolve: release } = Promise.withResolvers<void>();
    // Serve the first source of the Photo source example late, as a slow server
    // would.
    await page.route(
      (url) =>
        url.pathname.endsWith("/ariakit-ui-avatar-missing-photo.png") &&
        url.search === "?0",
      async (route) => {
        await held;
        await route.fulfill({ contentType: "image/svg+xml", body: retrySvg });
      },
    );
    // The request starts with the server HTML, so load the page again. The load
    // event waits for the photo, so wait for hydration instead.
    await page.goto(page.url(), { waitUntil: "domcontentloaded" });
    await page.waitForFunction(isPreviewHydrated);
    const box = page.getByRole("article", {
      name: "Photo source",
      exact: true,
    });
    const avatar = box.getByRole("img", { name: "Maya Rivera", exact: true });
    // The photo is decorative, so it has no role to query.
    const photo = avatar.locator("img");
    const fallback = avatar.getByText("MR", { exact: true });
    await test.expect(photo).toHaveCount(1);
    await test.expect(photo).not.toHaveAttribute("data-loaded");
    await test.expect(fallback).toBeVisible();
    await test
      .expect(box.getByText("Not loaded", { exact: true }))
      .toBeVisible();
    release();
    await test.expect(photo).toHaveAttribute("data-loaded");
    await test.expect(fallback).toBeHidden();
    // The example shows when the onLoad of the caller runs.
    await test.expect(box.getByText("Loaded", { exact: true })).toBeVisible();
  });

  test("keeps the fallback hidden while the next photo loads", async ({
    page,
  }) => {
    const box = page.getByRole("article", {
      name: "Photo source",
      exact: true,
    });
    const avatar = box.getByRole("img", { name: "Maya Rivera", exact: true });
    // This avatar renders a new image element for each source.
    const keyedAvatar = box.getByRole("img", {
      name: "Noah Patel",
      exact: true,
    });
    const working = box.getByRole("button", {
      name: "Working photo",
      exact: true,
    });
    // The photo is decorative, so it has no role to query.
    const photo = avatar.locator("img");
    const keyedPhoto = keyedAvatar.locator("img");
    const fallback = avatar.getByText("MR", { exact: true });
    const keyedFallback = keyedAvatar.getByText("NP", { exact: true });
    await working.click();
    await test.expect(photo).toHaveAttribute("data-loaded");
    await test.expect(keyedPhoto).toHaveAttribute("data-loaded");
    const { promise: held, resolve: release } = Promise.withResolvers<void>();
    // Hold the next missing source, as a slow server would. The browser keeps
    // painting the previous photo until then.
    await page.route(
      (url) =>
        url.pathname.endsWith("/ariakit-ui-avatar-missing-photo.png") &&
        url.search === "?2",
      async (route) => {
        await held;
        await route.fulfill({ status: 404 });
      },
    );
    const request = page.waitForRequest(
      (request) => new URL(request.url()).search === "?2",
    );
    await working.click();
    // React sets the new source before the browser requests it, so a fallback
    // that showed with the new source would already show here.
    await request;
    await test.expect(photo).toHaveAttribute("data-loaded");
    await test.expect(fallback).toBeHidden();
    // A new image element paints nothing until its photo loads.
    await test.expect(keyedPhoto).not.toHaveAttribute("data-loaded");
    await test.expect(keyedFallback).toBeVisible();
    release();
    await test.expect(photo).toHaveCount(0);
    await test.expect(fallback).toBeVisible();
    await test.expect(keyedPhoto).toHaveCount(0);
    await test.expect(keyedFallback).toBeVisible();
  });

  // The photo is in the server HTML and fails before the page hydrates, so no
  // error event reaches the image.
  test("keeps the fallback when the photo fails before hydration", async ({
    page,
  }) => {
    const box = page.getByRole("article", {
      name: "Failed photo",
      exact: true,
    });
    for (const name of ["Noah Patel", "Acme"]) {
      const avatar = box.getByRole("img", { name, exact: true });
      // The photo is decorative, so it has no role to query.
      await test.expect(avatar.locator("img")).toHaveCount(0);
    }
    await test
      .expect(
        box
          .getByRole("img", { name: "Noah Patel", exact: true })
          .getByText("NP", { exact: true }),
      )
      .toBeVisible();
  });

  test("tries a failed photo again when its source comes back", async ({
    page,
  }) => {
    const box = page.getByRole("article", { name: "Photo retry", exact: true });
    const avatar = box.getByRole("img", { name: "Rosa Delgado", exact: true });
    const button = box.getByRole("button", {
      name: "Other photo",
      exact: true,
    });
    // The photo is decorative, so it has no role to query.
    const photo = avatar.locator("img");
    await test.expect(photo).toHaveCount(0);
    // From now on, the route serves the first photo, as when a network error
    // goes away.
    await page.route("**/ariakit-ui-avatar-retry-photo.png", (route) =>
      route.fulfill({ contentType: "image/svg+xml", body: retrySvg }),
    );
    await button.click();
    await test.expect(photo).not.toHaveJSProperty("naturalWidth", 0);
    await button.click();
    await test.expect(photo).toHaveAttribute("src", /retry-photo/);
    await test.expect(photo).toHaveJSProperty("complete", true);
    await test.expect(photo).not.toHaveJSProperty("naturalWidth", 0);
  });

  test("renders the photo and the fallback in the server HTML", async ({
    page,
  }) => {
    const response = await page.request.get(page.url());
    const html = await response.text();
    test
      .expect(html)
      .toMatch(
        /<span[^>]*aria-label="Maya Rivera"[^>]*><img\b[^>]*src="data:[^>]*><span[^>]*>MR<\/span>/,
      );
  });
});
