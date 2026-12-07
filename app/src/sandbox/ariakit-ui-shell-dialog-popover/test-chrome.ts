import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import {
  largestStyleRecalculation,
  totalStyleRecalculation,
} from "#app/test-utils/style.ts";

// The number of paragraphs in the main area. A style recalculation that
// restyles the main area updates at least this many elements.
const updateCount = 300;

// Records the elements that join or leave the children of an element until the
// returned function runs. A portal used to add a placeholder element in place
// and remove it before the next frame, so the rendered page never shows it.
async function recordChildChanges(element: Locator) {
  const recorder = await element.evaluateHandle((target) => {
    const changes: string[] = [];
    const collect = (records: MutationRecord[]) => {
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) {
          changes.push(`added ${node.nodeName}`);
        }
        for (const node of Array.from(record.removedNodes)) {
          changes.push(`removed ${node.nodeName}`);
        }
      }
    };
    const observer = new MutationObserver(collect);
    observer.observe(target, { childList: true });
    return { changes, collect, observer };
  });
  return () =>
    recorder.evaluate(({ changes, collect, observer }) => {
      collect(observer.takeRecords());
      observer.disconnect();
      return changes;
    });
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("opens a modal dialog without adding elements to the shell", async ({
    q,
  }) => {
    const shell = q.main().locator("..");
    const stopRecording = await recordChildChanges(shell);
    await q.button("Invite people").click();
    await test.expect(q.dialog("Invite people")).toBeVisible();
    test.expect(await stopRecording()).toEqual([]);
  });

  test("opens a popover in a portal without adding elements to the shell", async ({
    q,
  }) => {
    const shell = q.main().locator("..");
    const stopRecording = await recordChildChanges(shell);
    await q.button("Notifications").click();
    await test.expect(q.dialog("Notifications")).toBeVisible();
    test.expect(await stopRecording()).toEqual([]);
  });

  test("opens a dialog from a plain button again without adding elements to the shell", async ({
    page,
    q,
  }) => {
    // The first open finds no disclosure element, so it uses the placeholder.
    // The dialog then knows the button that opened it.
    await q.button("Help").click();
    await test.expect(q.dialog("Help")).toBeVisible();
    await page.keyboard.press("Escape");
    await test.expect(q.dialog("Help")).toHaveCount(0);
    const shell = q.main().locator("..");
    const stopRecording = await recordChildChanges(shell);
    await q.button("Help").click();
    await test.expect(q.dialog("Help")).toBeVisible();
    test.expect(await stopRecording()).toEqual([]);
  });

  test("restyles the page once when a modal dialog opens", async ({
    page,
    q,
  }) => {
    // A modal dialog makes the rest of the page inert, which restyles the main
    // area once. If the dialog marked the page again while it opens, each style
    // read in between would restyle the main area again.
    const restyled = await totalStyleRecalculation(page, async () => {
      await q.button("Invite people").click();
      await test.expect(q.dialog("Invite people")).toBeVisible();
    });
    test.expect(restyled).toBeLessThan(updateCount * 2);
  });

  test("opens a popover in place without restyling the main area", async ({
    page,
    q,
  }) => {
    const restyled = await largestStyleRecalculation(page, async () => {
      await q.button("Filters").click();
      await test.expect(q.dialog("Filters")).toBeVisible();
    });
    test.expect(restyled).toBeLessThan(updateCount);
  });
});
