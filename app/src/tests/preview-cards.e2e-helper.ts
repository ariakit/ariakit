import type { Locator, Page, Route } from "@playwright/test";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// Helpers for the preview card tests in this folder.

// A preview frame loads lazily once it scrolls into view, and its example
// hydrates once its modules load. On a slow runner, the frame navigation can
// take longer than the assertion timeout, so the wait uses the test budget,
// like the preview hydration wait in withFramework.
export async function waitForFrameHydration(iframe: Locator) {
  await iframe.scrollIntoViewIfNeeded();
  const frame = iframe.contentFrame();
  await frame
    .locator("html[data-preview-hydrated]")
    .waitFor({ state: "attached" });
  return frame;
}

// The card shows its frame once the page in it has loaded and settled its
// popup. After a navigation, the wait spans the docs page, the card hydration,
// and the frame navigation, which can take longer than the assertion timeout on
// a slow runner, so the wait uses the test budget.
export async function waitForShownFrame(page: Page, title: string) {
  const iframe = page.locator(`iframe[title="${title}"]`);
  await page
    .locator(`[aria-busy="false"]:has(> iframe[title="${title}"])`)
    .waitFor({ state: "attached" });
  return iframe;
}

// A page with the Combobox Group example in a card outside a gallery. The cards
// of a gallery are tiles, and this card keeps the window, with no minimum
// height, so its frame has no floor and no grid row to fill.
export const COMBOBOX_GROUP_GUIDE = "/react/components/getting-started/";

// The frame of the Combobox Group card loads another preview, as it does after
// a link in the page.
export async function gotoPreviewInCard(page: Page, src: string) {
  await gotoAndSettle(page, COMBOBOX_GROUP_GUIDE);
  // The card is below the start of the guide, and its frame loads lazily as it
  // comes near the viewport.
  await page.locator('iframe[title="Combobox Group"]').scrollIntoViewIfNeeded();
  const iframe = await waitForShownFrame(page, "Combobox Group");
  await loadInFrame(iframe, src);
  return iframe;
}

export async function loadInFrame(iframe: Locator, src: string) {
  const frame = await (await iframe.elementHandle())?.contentFrame();
  if (!frame) throw new Error("No frame");
  const previousUrl = frame.url();
  await iframe.evaluate((element, src) => {
    if (element instanceof HTMLIFrameElement) {
      element.src = src;
    }
  }, src);
  // A Next.js preview redirects to the Next.js server, so the frame URL is not
  // the one set here. The wait includes the load event.
  await frame.waitForURL((url) => url.href !== previousUrl);
  await iframe.scrollIntoViewIfNeeded();
}

// A narrow card or a wide example can leave the example wider than its
// scroller. The example also stays taller than its scroller, so it can scroll
// vertically too.
export async function widenExample(scroller: Locator) {
  await scroller.evaluate((element) => {
    // Islands and slots wrap the example without boxes, next to styles.
    const example = [...element.querySelectorAll("*")].find((child) => {
      const { display } = getComputedStyle(child);
      return display !== "contents" && display !== "none";
    });
    if (!(example instanceof HTMLElement)) throw new Error("No example");
    // The example grows around its center, and scroll anchoring can follow a
    // node picked at an earlier scroll. Restoring the position drops that
    // anchor, and `overflow-anchor` keeps a new one from following the example.
    // https://github.com/ariakit/ariakit/issues/8428
    const doc = element.ownerDocument;
    const target =
      element === doc.body ? (doc.scrollingElement ?? element) : element;
    const { scrollLeft: left, scrollTop: top } = target;
    element.style.overflowAnchor = "none";
    example.style.minWidth = "3000px";
    example.style.minHeight = "3000px";
    target.scrollTo({ left, top, behavior: "instant" });
  });
}

// The article example announces that it loaded 1.8 seconds after it hydrates,
// and its card hydrates when it scrolls into view. On a slow runner, the card
// can take longer than the assertion timeout to hydrate, so the wait uses the
// test budget, like the resize handle waits in the preview card tests.
// https://github.com/ariakit/ariakit/issues/8006
export async function waitForArticle(article: Locator) {
  await article.scrollIntoViewIfNeeded();
  const status = article.getByRole("status");
  await status.filter({ hasText: "Article loaded" }).waitFor();
}

// The viewport edge is a ring. The border color follows the edge color even
// with no border to paint, so it would not show that the edge changed.
export async function getViewportEdge(viewport: Locator) {
  return viewport.evaluate((element) => {
    // A gallery tile rings the whole tile instead of its viewport, with a layer
    // that shows while the preview is active. A tile of a recipe gallery
    // selects its bounding box instead, which outlines the tile on the lines of
    // the grid, and hides the ring.
    const tile = element.closest("[data-preview-tile]");
    const ring = tile?.querySelector(":scope > [data-preview-ring]");
    if (!ring) return getComputedStyle(element).boxShadow;
    const edges = [
      ring,
      tile?.querySelector(":scope > [data-tile-bounding-box]"),
    ];
    return edges
      .map((edge) => {
        if (!edge) return "";
        const { display, visibility, boxShadow } = getComputedStyle(edge);
        return `${display} ${visibility} ${boxShadow}`;
      })
      .join(" | ");
  });
}

// The brand token and the computed edge write the same color in different
// formats, so an element with the brand color resolves the token as the browser
// writes the edge. The site theme can change the brand color. A gallery tile
// rings the whole tile instead of its viewport, with a layer that it marks
// while the preview is active. A tile of a recipe gallery selects its bounding
// box, which outlines the tile on the lines of the grid in place of the ring.
export async function hasBrandEdge(viewport: Locator) {
  return viewport.evaluate((element) => {
    const doc = element.ownerDocument;
    const probe = doc.createElement("div");
    probe.style.color = "var(--color-brand)";
    doc.body.append(probe);
    const brand = getComputedStyle(probe).color;
    probe.remove();
    const tile = element.closest("[data-preview-tile]");
    const edges: Element[] = tile
      ? Array.from(
          tile.querySelectorAll(
            ":scope > [data-preview-ring][data-active], :scope > [data-tile-bounding-box][data-selected]",
          ),
        )
      : [element];
    return edges.some((edge) => {
      const { visibility, boxShadow } = getComputedStyle(edge);
      return visibility === "visible" && boxShadow.includes(brand);
    });
  });
}

// Routes the modules that the islands in preview frames import to hydrate their
// examples. Returns the paths of the frames whose modules it routed, so a test
// can check that it changed the example it asserts on.
export async function routeExampleModules(
  page: Page,
  handler: (route: Route) => Promise<void>,
) {
  const routedFrames: string[] = [];
  await page.route("**/*", async (route, request) => {
    if (request.resourceType() !== "script") return route.fallback();
    const frame = request.frame();
    if (frame === page.mainFrame()) return route.fallback();
    const componentUrls: (string | null)[] = await frame
      .evaluate(() => {
        const islands = document.querySelectorAll("astro-island");
        return Array.from(islands, (island) => {
          const url = island.getAttribute("component-url");
          return url ? new URL(url, location.href).pathname : null;
        });
      })
      .catch(() => []);
    const { pathname } = new URL(request.url());
    if (!componentUrls.includes(pathname)) return route.fallback();
    routedFrames.push(new URL(frame.url()).pathname);
    await handler(route);
  });
  return routedFrames;
}

// The resize handle of a card names the viewport that it resizes, even while
// the handle is hidden.
export async function getPreviewViewport(article: Locator) {
  const handle = article.getByRole("separator", {
    name: "Resize preview",
    includeHidden: true,
  });
  const viewportId = await handle.getAttribute("aria-controls");
  return article.page().locator(`[id="${viewportId}"]`);
}

// The box of the example in an inline preview viewport, from the edges of the
// viewport.
export async function getExampleBox(viewport: Locator) {
  return viewport.evaluate((element) => {
    // Islands and slots wrap the example without boxes, next to styles.
    const example = [...element.querySelectorAll("*")].find((child) => {
      const { display } = getComputedStyle(child);
      return display !== "contents" && display !== "none";
    });
    if (!example) throw new Error("No example");
    const area = element.getBoundingClientRect();
    const box = example.getBoundingClientRect();
    return {
      top: box.top - area.top,
      bottom: area.bottom - box.bottom,
      height: box.height,
    };
  });
}
