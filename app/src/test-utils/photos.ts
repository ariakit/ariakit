import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { BrowserContext, Page } from "playwright";

const SRC_DIR = resolve(import.meta.dirname, "..");
const PHOTO_URL = "https://images.unsplash.com/**";

const portrait = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">',
  '<rect width="40" height="40" fill="#d97706"/>',
  '<circle cx="20" cy="16" r="7" fill="#fff7ed"/>',
  '<path d="M6 40c2-9 7-13 14-13s12 4 14 13z" fill="#fff7ed"/>',
  "</svg>",
].join("");

const landscape = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 45">',
  '<rect width="80" height="45" fill="#0369a1"/>',
  '<circle cx="60" cy="12" r="5" fill="#fef3c7"/>',
  '<path d="M0 45V32l22-18 20 16 12-8 26 20v3z" fill="#134e4a"/>',
  "</svg>",
].join("");

const hasPhotosCache = new Map<string, boolean>();

/**
 * Whether an example gets a photo with `getPhoto`. The pattern matches the
 * folders of the examples in `app/src`.
 */
export function hasPhotos(pattern: string) {
  if (process.env.CI) {
    const cached = hasPhotosCache.get(pattern);
    if (cached !== undefined) return cached;
  }
  const files = globSync(`${pattern}/index.*.tsx`, { cwd: SRC_DIR });
  const result = files.some((file) =>
    readFileSync(join(SRC_DIR, file), "utf-8").includes("/photos.ts"),
  );
  if (process.env.CI) {
    hasPhotosCache.set(pattern, result);
  }
  return result;
}

/**
 * Answers the photos of the examples with a drawing, so that a test never waits
 * for another server. Call it before the page loads, and only where a page has
 * photos, because a route turns off the HTTP cache of the browser.
 */
export function routePhotos(target: Pick<Page | BrowserContext, "route">) {
  if (process.env.DIAG_NOROUTE) return Promise.resolve();
  return target.route(PHOTO_URL, (route) => {
    const { searchParams } = new URL(route.request().url());
    const isSquare = searchParams.get("w") === searchParams.get("h");
    return route.fulfill({
      contentType: "image/svg+xml",
      body: isSquare ? portrait : landscape,
    });
  });
}
