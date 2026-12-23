/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createPerfMeasure } from "@ariakit/scripts/perf";
import type { PerfMeasureCallback } from "@ariakit/scripts/perf";
import type { Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";

// React renders the updates of clicks and key presses in a microtask, and reads
// `queueMicrotask` when it loads.
const updatePage = `<button>Update</button>
<script>
  const schedule = queueMicrotask;
  document.querySelector("button").onclick = () => {
    schedule(() => {
      const end = performance.now() + 100;
      while (performance.now() < end);
    });
  };
</script>`;

function getPageUrl(html: string) {
  return `data:text/html,${encodeURIComponent(html)}`;
}

// The `perf` fixture would also write the result to the files that
// `perf-compare` reads.
function measureOnce(
  page: Page,
  interaction: PerfMeasureCallback,
  testInfo: TestInfo,
) {
  const options = { iterations: 1, warmup: 0 };
  return createPerfMeasure(page, interaction, [], testInfo, options);
}

async function recordMicrotasks(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const order = await page.evaluate(async () => {
    const order: string[] = [];
    const element = document.createElement("div");
    const observer = new MutationObserver(() => order.push("observer"));
    observer.observe(element, { attributes: true });
    queueMicrotask(() => {
      order.push("first");
      queueMicrotask(() => order.push("nested"));
    });
    void Promise.resolve().then(() => order.push("promise"));
    queueMicrotask(() => {
      throw new Error("microtask error");
    });
    element.title = "changed";
    queueMicrotask(() => order.push("last"));
    await new Promise((resolve) => setTimeout(resolve));
    return order;
  });
  return { order, errors };
}

// A browser update can change what Chromium counts, and the report would then
// show it as a faster or slower interaction.
test("counts the microtasks of an input event as scripting", async ({
  page,
}, testInfo) => {
  await page.goto(getPageUrl(updatePage));
  const metrics = await measureOnce(
    page,
    (page) => page.getByRole("button", { name: "Update" }).click(),
    testInfo,
  );
  // The metric is CPU time, so a busy machine reports less than 100ms.
  expect(metrics.scripting).toBeGreaterThan(20);
});

test("counts the microtasks of an input event in an iframe", async ({
  page,
}, testInfo) => {
  await page.goto(getPageUrl(`<iframe srcdoc='${updatePage}'></iframe>`));
  const metrics = await measureOnce(
    page,
    (page) =>
      page
        .frameLocator("iframe")
        .getByRole("button", { name: "Update" })
        .click(),
    testInfo,
  );
  expect(metrics.scripting).toBeGreaterThan(20);
});

test("keeps the order and the errors of microtasks", async ({
  page,
}, testInfo) => {
  await page.goto(getPageUrl(updatePage));
  const expected = await recordMicrotasks(page);
  expect(expected).toEqual({
    order: ["first", "promise", "observer", "last", "nested"],
    errors: ["microtask error"],
  });
  let measured: typeof expected | undefined;
  await measureOnce(
    page,
    async (page) => {
      measured = await recordMicrotasks(page);
    },
    testInfo,
  );
  expect(measured).toEqual(expected);
});
