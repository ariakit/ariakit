/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import pixelmatch from "pixelmatch";
import type { Page, Request, Response } from "playwright";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import sharp from "sharp";
import type { OGImageItem } from "./api.ts";

const BASE_URL = process.env.OG_IMAGE_BASE_URL ?? "http://localhost:4321";
const PUBLIC_DIR = path.resolve(process.cwd(), "public");

// Maximum fraction of pixels allowed to differ before the image is considered
// changed. This avoids committing images that only differ due to sub-pixel
// rendering or anti-aliasing across runs.
const MAX_DIFF_PIXEL_RATIO = 0.001;
const MAX_BLANK_PIXEL_RATIO = 0.995;
const MAX_SCREENSHOT_ATTEMPTS = 3;
const MAX_DRAWS = 3;
const CONCURRENCY = 4;
const VIEWPORT = { width: 600, height: 315 };
const IMAGE_WIDTH = 1200;
// Chrome leaves out the thin lines of an example that is scaled down to its
// tile, so the screenshot is larger than the image.
const DEVICE_SCALE_FACTOR = 4;

function isImageRequest(request: Request) {
  return request.resourceType() === "image";
}

function getResponseError(response: Response) {
  const status = response.status();
  const request = response.request();
  // An example without one of its photos still renders.
  if (status < (isImageRequest(request) ? 400 : 500)) return;
  return `${status} ${request.method()} ${response.url()}`;
}

/** Adds an error when an image arrives, but can't be drawn. */
async function checkImage(response: Response, errors: string[]) {
  if (!isImageRequest(response.request())) return;
  // Some responses have no body, such as a redirect.
  const body = await response.body().catch(() => null);
  if (!body) return;
  try {
    // This reads all pixels, so it also fails when a part of the image is
    // missing.
    await sharp(body).stats();
  } catch {
    errors.push(`Broken image ${response.url()}`);
  }
}

function getRequestError(request: Request) {
  if (!isImageRequest(request)) return;
  const errorText = request.failure()?.errorText;
  // The page itself cancels a request, such as when it replaces a photo.
  if (errorText === "net::ERR_ABORTED") return;
  return `${errorText} ${request.method()} ${request.url()}`;
}

function assertNoErrors(item: OGImageItem, errors: string[]) {
  if (!errors.length) return;
  throw new Error(
    `Errors while rendering ${item.path}:\n${[...new Set(errors)].join("\n")}`,
  );
}

function isBlankImage(buffer: Buffer) {
  const image = PNG.sync.read(buffer);
  const pixels = image.data;
  const red = pixels[0];
  const green = pixels[1];
  const blue = pixels[2];
  const alpha = pixels[3];
  if (red == null) return false;
  if (green == null) return false;
  if (blue == null) return false;
  if (alpha == null) return false;
  let matchingPixels = 0;
  const totalPixels = image.width * image.height;
  if (!totalPixels) return false;
  for (let i = 0; i < pixels.length; i += 4) {
    const currentRed = pixels[i];
    const currentGreen = pixels[i + 1];
    const currentBlue = pixels[i + 2];
    const currentAlpha = pixels[i + 3];
    if (currentRed == null) continue;
    if (currentGreen == null) continue;
    if (currentBlue == null) continue;
    if (currentAlpha == null) continue;
    if (
      Math.abs(currentRed - red) <= 1 &&
      Math.abs(currentGreen - green) <= 1 &&
      Math.abs(currentBlue - blue) <= 1 &&
      Math.abs(currentAlpha - alpha) <= 1
    ) {
      matchingPixels += 1;
    }
  }
  return matchingPixels / totalPixels >= MAX_BLANK_PIXEL_RATIO;
}

async function hasSameText(newBuffer: Buffer, existingBuffer: Buffer) {
  const newImage = await sharp(newBuffer).metadata();
  const existingImage = await sharp(existingBuffer).metadata();
  return isDeepStrictEqual(newImage.exif, existingImage.exif);
}

async function isWithinTolerance(newBuffer: Buffer, existingBuffer: Buffer) {
  try {
    // Byte-identical files need no further comparison.
    if (Buffer.compare(newBuffer, existingBuffer) === 0) return true;
    // Another number of examples changes fewer pixels than the tolerance.
    if (!(await hasSameText(newBuffer, existingBuffer))) return false;
    const existingPng = PNG.sync.read(existingBuffer);
    const newPng = PNG.sync.read(newBuffer);
    if (
      existingPng.width !== newPng.width ||
      existingPng.height !== newPng.height
    ) {
      return false;
    }
    const totalPixels = existingPng.width * existingPng.height;
    const diffCount = pixelmatch(
      existingPng.data,
      newPng.data,
      undefined,
      existingPng.width,
      existingPng.height,
      { threshold: 0.1 },
    );
    return diffCount / totalPixels <= MAX_DIFF_PIXEL_RATIO;
  } catch (error) {
    console.warn("⚠️  Could not compare two images", error);
    return false;
  }
}

async function getItemsToGenerate() {
  const url = `${BASE_URL}/og-image/api`;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch from ${url}: ${response.statusText}`);
    }
    const items: OGImageItem[] = await response.json();
    return items;
  } catch (error) {
    console.error("Please make sure the dev server is running: `pnpm run dev`");
    throw error;
  }
}

async function assertNoErrorOverlay(page: Page, item: OGImageItem) {
  const errorText = await page.evaluate(() => {
    const overlay = document.querySelector("vite-error-overlay");
    if (overlay) {
      return (
        overlay.shadowRoot?.textContent?.trim() ||
        overlay.textContent?.trim() ||
        "Vite error overlay detected"
      );
    }
    const text = document.body.textContent?.trim();
    if (!text) return;
    if (!text.includes("An error occurred.")) return;
    if (!text.includes("Stack Trace")) return;
    return text;
  });
  if (errorText) {
    throw new Error(
      `Error overlay while rendering ${item.path}:\n${errorText.slice(0, 500)}`,
    );
  }
}

async function waitForImageReady(page: Page, item: OGImageItem) {
  await page.waitForLoadState("load");
  await assertNoErrorOverlay(page, item);
  // The page sets the attribute when its examples keep their size. See
  // _show-examples.ts.
  await page.waitForSelector("[data-og-image][data-ready]");
  const expectedText = item.title;
  if (expectedText) {
    await page.waitForFunction(
      (text) => document.body.textContent?.includes(text) ?? false,
      expectedText,
    );
  }
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
  });
  await assertNoErrorOverlay(page, item);
}

async function screenshotImage(page: Page, item: OGImageItem, url: string) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_SCREENSHOT_ATTEMPTS; attempt += 1) {
    const errors: string[] = [];
    const imageChecks: Promise<void>[] = [];
    const handleResponse = (response: Response) => {
      const error = getResponseError(response);
      if (error) {
        errors.push(error);
        return;
      }
      imageChecks.push(checkImage(response, errors));
    };
    const handleRequestFailed = (request: Request) => {
      const error = getRequestError(request);
      if (error) {
        errors.push(error);
      }
    };
    try {
      page.on("response", handleResponse);
      page.on("requestfailed", handleRequestFailed);
      const response = await page.goto(url, { waitUntil: "load" });
      if (response) {
        handleResponse(response);
      }
      assertNoErrors(item, errors);
      await waitForImageReady(page, item);
      const screenshot = await page.screenshot({
        type: "png",
        // An example that moves would give another image on each run.
        animations: "disabled",
        timeout: 60_000,
      });
      await Promise.all(imageChecks);
      assertNoErrors(item, errors);
      // The text leaves out the examples, because they are in frames.
      const text = await page.locator("[data-og-image]").innerText();
      // The metadata can hold only ASCII text, which a hash always is.
      const textHash = createHash("sha256").update(text).digest("hex");
      const buffer = await sharp(screenshot)
        // Git keeps each version of an image. The softer edges of this kernel
        // and fewer colors take less than a third of the space.
        .resize({ width: IMAGE_WIDTH, kernel: "mitchell" })
        .png({ palette: true, quality: 95 })
        .withExif({ IFD0: { ImageDescription: textHash } })
        .toBuffer();
      if (!isBlankImage(buffer)) return buffer;
      lastError = undefined;
    } catch (error) {
      lastError = error;
    } finally {
      page.off("response", handleResponse);
      page.off("requestfailed", handleRequestFailed);
    }
    if (attempt < MAX_SCREENSHOT_ATTEMPTS) {
      await page.waitForTimeout(500 * attempt);
    }
  }
  if (lastError) {
    throw lastError;
  }
  throw new Error(`Blank OG image after ${MAX_SCREENSHOT_ATTEMPTS} attempts`);
}

/**
 * Draws the image of an item, and returns `null` when the existing one is still
 * right. Chrome sometimes draws some text of a page half a pixel lower, which
 * is more than the tolerance. So this draws again until two draws agree, and
 * returns the last draw when none do.
 */
async function getNewImage(
  page: Page,
  item: OGImageItem,
  existingBuffer: Buffer | null,
) {
  const url = `${BASE_URL}/og-image${item.path}`;
  const draws: Buffer[] = [];
  while (draws.length < MAX_DRAWS) {
    const buffer = await screenshotImage(page, item, url);
    if (existingBuffer && (await isWithinTolerance(buffer, existingBuffer))) {
      return null;
    }
    for (const draw of draws) {
      if (await isWithinTolerance(buffer, draw)) return buffer;
    }
    draws.push(buffer);
    console.log(`🔁 Draw ${draws.length} of ${item.path} is new`);
  }
  return draws.at(-1) ?? null;
}

async function generateImage(page: Page, item: OGImageItem) {
  try {
    const imagePath = path.join(PUBLIC_DIR, item.imagePath);
    const relativePath = path.relative(PUBLIC_DIR, imagePath);
    const existingBuffer = fs.existsSync(imagePath)
      ? fs.readFileSync(imagePath)
      : null;
    const newBuffer = await getNewImage(page, item, existingBuffer);

    if (!newBuffer) {
      console.log(`⏭️  Skipped ${relativePath} (within tolerance)`);
    } else {
      fs.mkdirSync(path.dirname(imagePath), { recursive: true });
      fs.writeFileSync(imagePath, newBuffer);
      console.log(`✅ Generated ${relativePath}`);
    }
  } catch (e) {
    console.error(`❌ Failed to generate ${item.path}`);
    console.error(e);
    throw e;
  }
}

function removeStaleImages(items: OGImageItem[]) {
  const expectedPaths = new Set(
    items.map((item) => path.join(PUBLIC_DIR, item.imagePath)),
  );
  const ogImageDir = path.join(PUBLIC_DIR, "og-image");
  if (!fs.existsSync(ogImageDir)) return;
  for (const file of fs.readdirSync(ogImageDir)) {
    const filePath = path.join(ogImageDir, file);
    if (expectedPaths.has(filePath)) continue;
    fs.unlinkSync(filePath);
    console.log(`🗑️  Removed stale ${path.relative(PUBLIC_DIR, filePath)}`);
  }
}

async function main() {
  console.log("🔥 Generating OG images");
  // Use the full Chromium channel, because headless-shell produced incorrect
  // captures of images that repeat the same parts.
  const browser = await chromium.launch({
    channel: "chromium",
    // With the scale of the context alone, the first text of a new tab is half
    // a pixel lower in some runs.
    args: [`--force-device-scale-factor=${DEVICE_SCALE_FACTOR}`],
  });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  try {
    const items = await getItemsToGenerate();
    const [firstItem, ...remainingItems] = items;
    if (!firstItem) {
      throw new Error("No OG image items found");
    }
    const failedPaths: string[] = [];
    // Warm up the Astro route on one page before fanning out across tabs.
    const firstPage = await context.newPage();
    try {
      await generateImage(firstPage, firstItem);
    } catch (_error) {
      failedPaths.push(firstItem.path);
    } finally {
      await firstPage.close();
    }

    let nextIndex = 0;
    const workerCount = Math.min(CONCURRENCY, remainingItems.length);
    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        const page = await context.newPage();
        try {
          while (nextIndex < remainingItems.length) {
            const item = remainingItems[nextIndex];
            nextIndex += 1;
            if (!item) continue;
            try {
              await generateImage(page, item);
            } catch (_error) {
              failedPaths.push(item.path);
            }
          }
        } finally {
          await page.close();
        }
      }),
    );
    if (failedPaths.length) {
      throw new Error(
        `Failed to generate OG images for: ${failedPaths.join(", ")}`,
      );
    }
    removeStaleImages(items);
    console.log("✨ Done");
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
