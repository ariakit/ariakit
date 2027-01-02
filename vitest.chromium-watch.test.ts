import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import type { Browser } from "playwright";
import { expect, test, vi } from "vitest";
import { watchFrames } from "./vitest.chromium-watch.ts";

// Chromium needs much longer than a test to draw the one tile of this page, and
// the next frame waits for it, as in a real stall.
const layers = Array.from({ length: 20_000 }, (_, i) => i);
const slowPage = `
  <svg width="250" height="250">
    <filter id="slow" x="0" y="0" width="1" height="1">
      ${layers.map((i) => `<feTurbulence baseFrequency="0.05" numOctaves="200" seed="${i}" result="layer${i}" />`).join("")}
      <feMerge>${layers.map((i) => `<feMergeNode in="layer${i}" />`).join("")}</feMerge>
    </filter>
    <rect width="0" height="250" filter="url(#slow)" />
  </svg>
`;

async function openStuckPage(browser: Browser, limit = 1000) {
  const page = await browser.newPage();
  await page.setContent(slowPage);
  await page.evaluate(() => {
    document.querySelector("rect")?.setAttribute("width", "250");
    // Each frame must change something, or the page has nothing to draw.
    let width = 0;
    const draw = () => {
      width = width === 1 ? 2 : 1;
      document.body.style.outline = `${width}px solid`;
      requestAnimationFrame(draw);
    };
    draw();
  });
  const logs: string[] = [];
  const log = (message: string) => logs.push(message);
  void watchFrames(page, { limit, interval: 100, log });
  return { page, logs };
}

vi.setConfig({ testTimeout: 20_000 });

// https://github.com/ariakit/ariakit/issues/9335
test("reports what a page that stopped drawing waits for", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  const { logs } = await openStuckPage(browser);
  await expect.poll(() => logs, { timeout: 15_000 }).toHaveLength(2);
  expect(logs[0]).toBe("Chromium stopped drawing a page for 1s.");
  expect(logs[1]).toMatch(/^Restarted the GPU process of Chromium\./);
  expect(logs[1]).toContain('"has_pending_tree":true');
  expect(logs[1]).toContain(
    '"begin_main_frame_state":"BEGIN_MAIN_FRAME_READY_TO_COMMIT"',
  );
});

test("restarts the GPU process once for two pages", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  const pages = await Promise.all([
    openStuckPage(browser),
    openStuckPage(browser),
  ]);
  const getLogs = () => pages.flatMap(({ logs }) => logs);
  await expect.poll(getLogs, { timeout: 15_000 }).toHaveLength(3);
  const restarts = getLogs().filter((log) => log.startsWith("Restarted"));
  expect(restarts).toHaveLength(1);
  // A second restart at the same time would break the report of the first one.
  expect(restarts[0]?.match(/"has_pending_tree":true/g)).toHaveLength(2);
});

test("does not restart again for a page that stopped before the restart", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  const first = await openStuckPage(browser);
  const second = await openStuckPage(browser, 2000);
  await expect.poll(() => first.logs, { timeout: 15_000 }).toHaveLength(2);
  expect(second.logs).toHaveLength(0);
  await expect.poll(() => second.logs, { timeout: 15_000 }).toHaveLength(1);
  // Reading the state before a second restart takes less than a second.
  await sleep(1000);
  expect(second.logs).toEqual(["Chromium stopped drawing a page for 2s."]);
});

test("does not restart for a page that draws again in time", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  const page = await browser.newPage();
  const logs: string[] = [];
  const log = (message: string) => logs.push(message);
  void watchFrames(page, { limit: 1000, interval: 100, log });
  // The main thread is free again before the watcher stops reading the state.
  await page.evaluate(() => {
    const end = performance.now() + 2000;
    while (performance.now() < end) {}
  });
  await expect.poll(() => logs).toHaveLength(2);
  expect(logs).toEqual([
    "Chromium stopped drawing a page for 1s.",
    "The page draws again without a restart.",
  ]);
});

test("restarts for the other page when one of two pages draws again", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  const busyPage = await browser.newPage();
  const stuck = await openStuckPage(browser, 1500);
  const busyLogs: string[] = [];
  const log = (message: string) => busyLogs.push(message);
  void watchFrames(busyPage, { limit: 1000, interval: 100, log });
  // The busy page starts the restart, and draws again before it happens. The
  // stuck page stops in between.
  await busyPage.evaluate(() => {
    const end = performance.now() + 2000;
    while (performance.now() < end) {}
  });
  await expect.poll(() => stuck.logs, { timeout: 15_000 }).toHaveLength(2);
  expect(busyLogs[1]).toBe("The page draws again without a restart.");
  expect(stuck.logs[1]).toMatch(/^Restarted the GPU process of Chromium\./);
});

test("restarts for a later page after a restart failed", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  vi.spyOn(browser, "newBrowserCDPSession").mockRejectedValueOnce(
    new Error("No session"),
  );
  const first = await openStuckPage(browser);
  await expect.poll(() => first.logs, { timeout: 15_000 }).toHaveLength(2);
  expect(first.logs[1]).toContain("No session");
  const second = await openStuckPage(browser);
  await expect.poll(() => second.logs, { timeout: 15_000 }).toHaveLength(2);
  expect(second.logs[1]).toMatch(/^Restarted the GPU process of Chromium\./);
});

// A paused clock also stops the requestAnimationFrame of the page.
test("does not restart for a page with a paused clock", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  const page = await browser.newPage();
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
  await page.goto("data:text/html,<p>Paused</p>");
  const logs: string[] = [];
  const log = (message: string) => logs.push(message);
  void watchFrames(page, { limit: 500, interval: 100, log });
  await sleep(2000);
  expect(logs).toEqual([]);
});

test("does not count as a click of the user", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  const page = await browser.newPage();
  // Most methods of the page count as a click too, such as page.evaluate(), so
  // the page reports its own state after several frames of the watcher.
  const report = page.waitForEvent("console");
  await page.goto(`data:text/html,<script>
    setTimeout(() => console.log(navigator.userActivation.hasBeenActive), 1000);
  </script>`);
  void watchFrames(page, { interval: 50 });
  expect((await report).text()).toBe("false");
});

// https://github.com/ariakit/ariakit/issues/9335
test("frees the main thread of a page that stopped drawing", async () => {
  await using browser = await chromium.launch({ channel: "chromium" });
  const { page } = await openStuckPage(browser);
  const session = await page.context().newCDPSession(page);
  // No state shows that the slow frame started. It takes two frames, and then a
  // new size makes the main thread wait for the frame that can't finish.
  await sleep(500);
  await session.send("Emulation.setDeviceMetricsOverride", {
    width: 700,
    height: 500,
    deviceScaleFactor: 1,
    mobile: false,
  });
  expect(await page.evaluate(() => innerWidth)).toBe(700);
});
