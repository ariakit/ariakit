/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Page } from "@playwright/test";
import { flushFrames } from "./preview.ts";

export interface TraceEvent {
  [key: string]: unknown;
}

/**
 * Runs an action while Chrome traces the timeline of the page, and returns the
 * events of the trace. Chromium only.
 */
export async function traceTimeline(page: Page, action: () => Promise<void>) {
  const session = await page.context().newCDPSession(page);
  const events: TraceEvent[] = [];
  session.on("Tracing.dataCollected", ({ value }) => {
    events.push(...value);
  });
  try {
    await session.send("Tracing.start", {
      categories: "devtools.timeline",
      transferMode: "ReportEvents",
    });
    await action();
    // The browser applies the invalidations of the action, such as style, on
    // the next rendering frame. The second frame ensures that the trace
    // includes them before recording stops.
    await flushFrames(page);
    const complete = new Promise<void>((resolve) => {
      session.once("Tracing.tracingComplete", () => resolve());
    });
    await session.send("Tracing.end");
    await complete;
    return events;
  } finally {
    await session.detach();
  }
}
