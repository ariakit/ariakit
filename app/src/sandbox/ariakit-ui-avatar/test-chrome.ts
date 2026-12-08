import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import { withFramework } from "#app/test-utils/preview.ts";

const retrySvg =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><rect width='40' height='40' fill='green'/></svg>";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("hides an avatar without a label from assistive technology", async ({
    q,
  }) => {
    const avatar = query(q.article("Default")).text("HK");
    await test.expect(avatar).toHaveAttribute("aria-hidden", "true");
    await test.expect(avatar).not.toHaveAttribute("role");
  });

  test("exposes a labelled avatar as one image", async ({ q }) => {
    const avatar = query(q.article("Labelled avatar")).img("Hana Kobayashi");
    await test.expect(avatar).toHaveText("HK");
    await test.expect(avatar).not.toHaveAttribute("aria-hidden");
  });

  test("keeps the link role of an avatar that renders a link", async ({
    q,
  }) => {
    const link = query(q.article("Link avatar")).link("Hana Kobayashi");
    await test.expect(link).toHaveAttribute("href", "#hana");
    await test.expect(link).not.toHaveAttribute("aria-hidden");
  });

  test("gives a labelled group the group role", async ({ q }) => {
    const group = query(q.article("Group")).group("Project members");
    await test.expect(query(group).img()).toHaveCount(5);
    await test.expect(query(group).img("3 more members")).toHaveText("+3");
  });

  // The photos are in the server HTML and usually load before the page
  // hydrates, so no load event reaches the image.
  test("hides the fallback once the photo loads, in any order", async ({
    q,
  }) => {
    const box = query(q.article("Photo"));
    for (const [name, initials] of [
      ["Maya Rivera", "MR"],
      // The fallback comes before the image.
      ["Acme", "A"],
    ] as const) {
      const avatar = box.img(name);
      // The photo is decorative, so it has no role to query.
      await test.expect(avatar.locator("img")).toHaveAttribute("data-loaded");
      await test.expect(query(avatar).text(initials)).toBeHidden();
    }
  });

  test("shows the fallback while the photo loads", async ({ page, q }) => {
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
    const box = query(q.article("Photo source"));
    const avatar = box.img("Maya Rivera");
    // The photo is decorative, so it has no role to query.
    const photo = avatar.locator("img");
    const fallback = query(avatar).text("MR");
    await test.expect(photo).toHaveCount(1);
    await test.expect(photo).not.toHaveAttribute("data-loaded");
    await test.expect(fallback).toBeVisible();
    await test.expect(box.text("Not loaded")).toBeVisible();
    release();
    await test.expect(photo).toHaveAttribute("data-loaded");
    await test.expect(fallback).toBeHidden();
    // The example shows when the onLoad of the caller runs.
    await test.expect(box.text("Loaded")).toBeVisible();
  });

  test("keeps the fallback hidden while the next photo loads", async ({
    page,
    q,
  }) => {
    const box = query(q.article("Photo source"));
    const avatar = box.img("Maya Rivera");
    // This avatar renders a new image element for each source.
    const keyedAvatar = box.img("Noah Patel");
    const working = box.button("Working photo");
    // The photo is decorative, so it has no role to query.
    const photo = avatar.locator("img");
    const keyedPhoto = keyedAvatar.locator("img");
    const fallback = query(avatar).text("MR");
    const keyedFallback = query(keyedAvatar).text("NP");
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
    q,
  }) => {
    const box = query(q.article("Failed photo"));
    for (const name of ["Noah Patel", "Acme"]) {
      const avatar = box.img(name);
      // The photo is decorative, so it has no role to query.
      await test.expect(avatar.locator("img")).toHaveCount(0);
    }
    await test.expect(query(box.img("Noah Patel")).text("NP")).toBeVisible();
  });

  test("follows the photo source after a failure", async ({ q }) => {
    const box = query(q.article("Photo source"));
    const avatar = box.img("Maya Rivera");
    const working = box.button("Working photo");
    // The photo is decorative, so it has no role to query.
    const photo = avatar.locator("img");
    const fallback = query(avatar).text("MR");
    await test.expect(photo).toHaveCount(0);
    await test.expect(fallback).toBeVisible();
    await working.click();
    await test.expect(photo).toHaveJSProperty("complete", true);
    await test.expect(photo).not.toHaveJSProperty("naturalWidth", 0);
    await test.expect(photo).toHaveAttribute("data-loaded");
    await test.expect(fallback).toBeHidden();
    await test.expect(box.text("Loaded")).toBeVisible();
    // A new missing source fails after the image mounts, so the error event
    // removes the photo.
    await working.click();
    await test.expect(photo).toHaveCount(0);
    await test.expect(fallback).toBeVisible();
    await test.expect(box.text("Not loaded")).toBeVisible();
  });

  test("follows the photo source set after a failure", async ({ q }) => {
    const box = query(q.article("Photo source set"));
    const avatar = box.img("Owen Walsh");
    // The photo is decorative, so it has no role to query.
    const photo = avatar.locator("img");
    await test.expect(photo).toHaveCount(0);
    await box.button("Working photo set").click();
    await test.expect(photo).toHaveJSProperty("complete", true);
    await test.expect(photo).not.toHaveJSProperty("naturalWidth", 0);
  });

  test("tries a failed photo again when its source comes back", async ({
    page,
    q,
  }) => {
    const box = query(q.article("Photo retry"));
    const avatar = box.img("Rosa Delgado");
    const button = box.button("Other photo");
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
