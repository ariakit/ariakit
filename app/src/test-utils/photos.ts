import type { BrowserContext, Page } from "playwright";

const PHOTO_URL = "https://images.unsplash.com/**";

const portrait = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">',
  '<rect width="40" height="40" fill="#d97706"/>',
  '<circle cx="20" cy="16" r="7" fill="#fff7ed"/>',
  '<path d="M6 40c2-9 7-13 14-13s12 4 14 13z" fill="#fff7ed"/>',
  "</svg>",
].join("");

/**
 * Answers the photos of the examples with a drawn portrait, so that a test
 * never waits for another server. Call it before the page loads, and only where
 * a page has photos, because a route turns off the HTTP cache of the browser.
 */
export function routePhotos(target: Pick<Page | BrowserContext, "route">) {
  return target.route(PHOTO_URL, (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: portrait }),
  );
}
