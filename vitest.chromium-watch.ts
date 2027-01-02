import { setTimeout as sleep } from "node:timers/promises";
import type { Browser, CDPSession, Page } from "playwright";

// Chromium closes the browser on the sixth restart in a short time.
const maxRestarts = 3;

interface Restarts {
  count: number;
  /** When the last restart happened. */
  time: number;
  current?: Promise<void>;
}

// All pages of a browser share its GPU process.
const restartsByBrowser = new WeakMap<Browser, Restarts>();

interface WatchOptions {
  /** How long a page can go without a frame, in milliseconds. */
  limit?: number;
  /** The pause between two checks, in milliseconds. */
  interval?: number;
  log?: (message: string) => void;
}

interface SchedulerState {
  major_state: Record<string, string>;
  minor_state: Record<string, boolean | number | string>;
}

interface TraceEvent {
  pid: number;
  args?: { cc_scheduler_state?: { state_machine?: SchedulerState } };
}

/** Returns whether the promise settles before the delay ends. */
function settles(promise: Promise<unknown>, delay: number) {
  const settled = promise.then(
    () => true,
    () => true,
  );
  return Promise.race([settled, sleep(delay, false, { ref: false })]);
}

// page.evaluate() would count as a click of the user, also for the test iframe.
async function requestFrame(session: CDPSession) {
  const { frameTree } = await session.send("Page.getFrameTree");
  // The page can have a paused clock, which stops its requestAnimationFrame. An
  // isolated world has its own, and a navigation removes that world, so each
  // request asks for it again. Chromium reuses a world with the same name.
  const { executionContextId } = await session.send(
    "Page.createIsolatedWorld",
    { frameId: frameTree.frame.id, worldName: "watch-frames" },
  );
  return session.send("Runtime.evaluate", {
    contextId: executionContextId,
    expression: "new Promise(requestAnimationFrame)",
    awaitPromise: true,
  });
}

/**
 * Returns what the compositor, the part of Chromium that draws, waits for in
 * each page with an unfinished frame. It leaves out the false and zero fields.
 */
async function readWaitingFrames(session: CDPSession) {
  const states = new Map<number, SchedulerState>();
  // The protocol doesn't describe the events of a trace.
  const collect = ({ value }: { value: object[] }) => {
    for (const event of value as TraceEvent[]) {
      const state = event.args?.cc_scheduler_state?.state_machine;
      if (state) {
        states.set(event.pid, state);
      }
    }
  };
  session.on("Tracing.dataCollected", collect);
  const complete = new Promise((resolve) => {
    session.once("Tracing.tracingComplete", resolve);
  });
  await session.send("Tracing.start", {
    traceConfig: {
      excludedCategories: ["*"],
      includedCategories: ["disabled-by-default-cc.debug.scheduler"],
    },
  });
  // A compositor that gets the frames of the display records its state on each.
  await sleep(250);
  await session.send("Tracing.end");
  await complete;
  if (!states.size) return "unknown, no compositor recorded its state";
  const waiting = Array.from(states.values())
    .filter(
      ({ major_state, minor_state }) =>
        minor_state.has_pending_tree ||
        major_state.begin_main_frame_state !== "BEGIN_MAIN_FRAME_IDLE",
    )
    .map(({ major_state, minor_state }) => {
      const fields = Object.entries({ ...major_state, ...minor_state });
      return Object.fromEntries(fields.filter(([, value]) => value));
    });
  return JSON.stringify(waiting);
}

async function readState(session: CDPSession) {
  const reading = readWaitingFrames(session).catch(String);
  // No page can start a trace while its main thread is blocked.
  if (await settles(reading, 2000)) return reading;
  return "unknown, a main thread is blocked";
}

async function watch(
  page: Page,
  { limit = 10_000, interval = 2000, log = console.warn }: WatchOptions,
) {
  const browser = page.context().browser();
  if (!browser) return;
  let crashed = false;
  page.once("crash", () => {
    crashed = true;
  });
  const restarts = restartsByBrowser.get(browser) ?? { count: 0, time: 0 };
  restartsByBrowser.set(browser, restarts);

  const restart = async (frame: Promise<unknown>) => {
    const session = await browser.newBrowserCDPSession();
    const state = await readState(session);
    // The page can draw again, or close, while Chromium records the state.
    if (!(await settles(frame, 0))) {
      restarts.count++;
      await session.send("Browser.crashGpuProcess");
      restarts.time = performance.now();
      log(`Restarted the GPU process of Chromium. Waiting frames: ${state}`);
    }
    await session.detach();
  };

  const session = await page.context().newCDPSession(page);
  while (!page.isClosed()) {
    const start = performance.now();
    const frame = requestFrame(session);
    if (await settles(frame, limit)) {
      await sleep(interval, undefined, { ref: false });
      continue;
    }
    if (crashed) return;
    log(`Chromium stopped drawing a page for ${limit / 1000}s.`);
    // A restart also frees the pages that stopped before it. If the page that
    // started it draws again first, the other pages still need one.
    while (!(await settles(frame, 0)) && restarts.time < start) {
      if (!restarts.current) {
        if (restarts.count >= maxRestarts) {
          log("Chromium had too many restarts of its GPU process.");
          return;
        }
        restarts.current = restart(frame).finally(() => {
          restarts.current = undefined;
        });
      }
      await restarts.current;
    }
    if (!(await settles(frame, limit))) continue;
    if (page.isClosed()) return;
    if (restarts.time < start) {
      log("The page draws again without a restart.");
      continue;
    }
    const time = Math.round(performance.now() - restarts.time);
    log(`The page draws again ${time}ms after the restart.`);
  }
}

/**
 * Chromium can stop drawing a page for good, and then the main thread waits
 * forever for the next frame. Every later click and test file on that page
 * times out or stops. This watches the page from Node, and restarts the GPU
 * process when the page has no frame for too long. Without that process, the
 * compositor drops the frame that it waits for, and the page draws again. The
 * other pages of the browser miss a few frames, and a second restart leaves
 * them without WebGL.
 * https://github.com/ariakit/ariakit/issues/9335
 */
export async function watchFrames(page: Page, options: WatchOptions = {}) {
  try {
    await watch(page, options);
  } catch (error) {
    // The run can end and close the page at any time.
    if (page.isClosed()) return;
    const { log = console.warn } = options;
    log(`Could not watch a page of Chromium: ${String(error)}`);
  }
}
