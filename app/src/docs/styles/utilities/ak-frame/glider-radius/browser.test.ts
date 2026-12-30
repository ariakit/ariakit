import { beforeAll, describe, expect, onTestFinished, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  expectMeasure,
  getComputedLength,
  getRadiusCenter,
} from "#app/test-utils/browser/measure.ts";

// The figure shows the tabs at 1.5×.
const ZOOM = 1.5;

// The center of the box radius sits one radius in from the start corner of the
// box, so it follows the box as it travels.
function getBoxOffset(tab: Locator) {
  const box = getBox(tab);
  const radius = getComputedLength(tab.element(), "border-top-left-radius");
  const center = getRadiusCenter("Box radius");
  return center.x - (box.x + radius * ZOOM);
}

// The figure reads the box on the next frame and draws it after that frame. At
// 0.1×, a box still in motion would take over a second to arrive. Read it once
// so a late arrival fails the test.
async function expectTravelEnd(tab: Locator) {
  await flushFrames();
  expect(getBoxOffset(tab)).toBeCloseTo(0, 0);
}

// Measure from the press in the browser to the scrubber reaching the end. When
// a replay starts at the end, the scrubber must leave it first.
function recordPlayback(time: Locator) {
  const slider = time.element();
  const isAtEnd = () => slider.getAttribute("aria-valuetext") === "100%";
  return new Promise<number>((resolve) => {
    let start: number | undefined;
    let left = !isAtEnd();
    const onPress = (event: PointerEvent) => {
      start = event.timeStamp;
    };
    document.addEventListener("pointerdown", onPress, {
      capture: true,
      once: true,
    });
    const observer = new MutationObserver(() => {
      if (start == null) return;
      if (!isAtEnd()) {
        left = true;
        return;
      }
      if (!left) return;
      observer.disconnect();
      resolve(performance.now() - start);
    });
    observer.observe(slider, { attributeFilter: ["aria-valuetext"] });
    onTestFinished(() => {
      document.removeEventListener("pointerdown", onPress, true);
      observer.disconnect();
    });
  });
}

async function startSlowTravel() {
  const members = page.getByRole("tab", { name: "Members" });
  const replay = page.getByRole("button", { name: "Replay" });
  const time = page.getByRole("slider", { name: "Time" });
  await page.getByRole("radio", { name: "0.1×" }).click();
  await members.click();
  await expect.element(replay).toBeEnabled();
  return { members, replay, time };
}

test("shows the radii of the tab list and the box, and the padding, at 1×", async () => {
  const list = page.getByRole("tablist", { name: "Section" }).element();
  for (const name of ["Members", "Overview"]) {
    const tab = page.getByRole("tab", { name });
    await tab.click();
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    // The box copies the frame of the selected tab.
    const tabRadius = getComputedLength(
      tab.element(),
      "border-top-left-radius",
    );
    const listRadius = getComputedLength(list, "border-top-left-radius");
    const padding =
      getComputedLength(list, "padding-top") +
      getComputedLength(list, "border-top-width");
    await expectMeasure("Tab list radius", listRadius);
    await expectMeasure("Box radius", tabRadius);
    await expectMeasure("Tab list padding", padding);
    await expect.poll(() => getBoxOffset(tab)).toBeCloseTo(0, 0);
  }
});

test("slows down, replays, and scrubs the travel of the box", async () => {
  const time = page.getByRole("slider", { name: "Time" });
  const replay = page.getByRole("button", { name: "Replay" });
  const members = page.getByRole("tab", { name: "Members" });
  const normal = page.getByRole("radio", { name: "1×" });
  const slow = page.getByRole("radio", { name: "0.1×" });
  await expect.element(replay).toBeDisabled();
  // The speed is a radio group, so the arrow keys select a speed.
  normal.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(slow).toBeChecked();
  // The speed applies before the first frame of the travel. At 0.1× the travel
  // takes 2s. The lower bound allows WebKit to date an animation back to its
  // last frame.
  const travel = recordPlayback(time);
  await members.click();
  await expect.element(replay).toBeEnabled();
  await expect
    .element(time, { timeout: 5000 })
    .toHaveAttribute("aria-valuetext", "100%");
  expect(await travel).toBeGreaterThan(1000);
  await expect.poll(() => getBoxOffset(members)).toBeCloseTo(0, 0);

  // The replay should take the same 2s, instead of the 200ms at full speed.
  const duration = recordPlayback(time);
  await replay.click();
  await expect
    .element(time, { timeout: 5000 })
    .toHaveAttribute("aria-valuetext", "100%");
  expect(await duration).toBeGreaterThan(1000);

  // WebKit can start new transitions when a finished transition plays again. A
  // replay at full speed leaves those on the path of the scrubber.
  slow.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(normal).toBeChecked();
  await replay.click();
  await expect.element(time).toHaveAttribute("aria-valuetext", "100%");

  // Home moves the box back to the tab it left. End moves it to the new tab.
  await expect.element(time).not.toHaveAttribute("aria-valuetext", "0%");
  time.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(time).toHaveAttribute("aria-valuetext", "0%");
  const activity = page.getByRole("tab", { name: "Activity" });
  await expect.poll(() => getBoxOffset(activity)).toBeCloseTo(0, 0);
  await userEvent.keyboard("{End}");
  await expect.element(time).toHaveAttribute("aria-valuetext", "100%");
  await expect.poll(() => getBoxOffset(members)).toBeCloseTo(0, 0);

  // A scrub holds the box in place until the selection changes.
  await userEvent.keyboard(`{Home}${"{ArrowRight}".repeat(50)}`);
  await expect.element(time).toHaveAttribute("aria-valuetext", "50%");
  const overview = page.getByRole("tab", { name: "Overview" });
  await overview.click();
  await expect.element(overview).toHaveAttribute("aria-selected", "true");
  await expect.element(time).toHaveAttribute("aria-valuetext", "100%");
  await expect.poll(() => getBoxOffset(overview)).toBeCloseTo(0, 0);
});

test("keeps a finished travel at its end when the speed changes", async () => {
  const members = page.getByRole("tab", { name: "Members" });
  await members.click();
  await expect
    .element(page.getByRole("button", { name: "Replay" }))
    .toBeEnabled();
  await expect.poll(() => getBoxOffset(members)).toBeCloseTo(0, 0);
  const speed = page.getByRole("radio", { name: "0.25×" });
  await speed.click();
  await expect.element(speed).toBeChecked();
  // Replaying the finished travel at 0.25× would move the box for 800ms.
  await expectTravelEnd(members);
});

test("shows the end of the travel when a key ends a scrub", async () => {
  const { members, time } = await startSlowTravel();
  // Home changes nothing while the travel is still at its start.
  await expect.element(time).not.toHaveAttribute("aria-valuetext", "0%");
  time.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(time).toHaveAttribute("aria-valuetext", "0%");
  // A key on the selected tab ends the scrub and the travel under it.
  members.element().focus();
  await userEvent.keyboard("{Shift}");
  await expect.element(time).toHaveAttribute("aria-valuetext", "100%");
  await expectTravelEnd(members);
});

test("shows the end of the travel when the focus ring ends it", async () => {
  const { members, time } = await startSlowTravel();
  await expect.element(time).not.toHaveAttribute("aria-valuetext", "100%");
  // A key shows the focus ring on the clicked tab. The box goes there at once.
  await userEvent.keyboard("{Shift}");
  await expect.element(members).toHaveAttribute("data-focus-visible");
  await expect.element(time).toHaveAttribute("aria-valuetext", "100%");
  await expectTravelEnd(members);
});

test("shows the end of the travel when a faster replay of it ends", async () => {
  const { members, replay, time } = await startSlowTravel();
  await expect.element(time).not.toHaveAttribute("aria-valuetext", "0%");
  // The travel still runs at 0.1× when the replay starts at 1×.
  await replay.click();
  await page.getByRole("radio", { name: "1×" }).click();
  await expect.element(time).toHaveAttribute("aria-valuetext", "100%");
  await expectTravelEnd(members);
});

// In Firefox a hover during a replay can restart the transitions.
test("keeps a scrub while the pointer moves over the subject", async () => {
  const { members, time } = await startSlowTravel();
  await expect.element(time).not.toHaveAttribute("aria-valuetext", "0%");
  time.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(time).toHaveAttribute("aria-valuetext", "0%");
  await page.getByRole("tab", { name: "Overview" }).hover();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  // A restyle starts transitions on the next frame, sends transitionrun on the
  // second frame, and updates the scrubber on the third.
  await flushFrames(3);
  await expect.element(time).toHaveAttribute("aria-valuetext", "0%");
  await members.click();
  await expect.element(time).toHaveAttribute("aria-valuetext", "100%");
  await expectTravelEnd(members);
});

// The glider removes the moving elements in these modes. The transitions of the
// last change can no longer run.
for (const { name, media } of [
  { name: "reduced motion", media: { reducedMotion: "reduce" } },
  { name: "forced colors mode", media: { forcedColors: "active" } },
] as const) {
  test(`turns the playback off when ${name} turns on`, async () => {
    const replay = page.getByRole("button", { name: "Replay" });
    const time = page.getByRole("slider", { name: "Time" });
    await page.getByRole("tab", { name: "Members" }).click();
    await expect.element(replay).toBeEnabled();
    await expect.element(time).toBeEnabled();
    await commands.emulateMedia(media);
    await expect.element(replay).toBeDisabled();
    await expect.element(time).toBeDisabled();
    // The glider sets up again on the next frames. The controls stay off until
    // the next transition, even after motion returns.
    await commands.emulateMedia({
      reducedMotion: "no-preference",
      forcedColors: "none",
    });
    await flushFrames();
    await expect.element(replay).toBeDisabled();
    await page.getByRole("tab", { name: "Overview" }).click();
    await expect.element(replay).toBeEnabled();
  });
}

describe("with reduced motion", () => {
  // Start with the preference in effect before the preview mounts.
  beforeAll(() => commands.emulateMedia({ reducedMotion: "reduce" }));

  test("keeps the playback off and measures the tab", async () => {
    const tab = page.getByRole("tab", { name: "Members" });
    await tab.click();
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    const tabRadius = getComputedLength(
      tab.element(),
      "border-top-left-radius",
    );
    await expectMeasure("Box radius", tabRadius);
    await expect.poll(() => getBoxOffset(tab)).toBeCloseTo(0, 0);
    await expect
      .element(page.getByRole("button", { name: "Replay" }))
      .toBeDisabled();
    await expect
      .element(page.getByRole("slider", { name: "Time" }))
      .toBeDisabled();
  });
});
