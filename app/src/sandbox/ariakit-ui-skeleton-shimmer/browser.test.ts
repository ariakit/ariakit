import { beforeEach, expect, test, vi } from "vitest";
import { page, commands, userEvent } from "vitest/browser";

// The simulated request takes 2 seconds.
const LATENCY = 2000;

// The fade is a CSS animation, and no other page state tells whether the
// content fades in.
function getAnimationName(text: string) {
  return getComputedStyle(page.getByText(text).element()).animationName;
}

// A provider click can advance fake timers while it waits for the button, past
// the pending state. Pressing Enter leaves the clock still.
async function reload() {
  const button = page.getByRole("button", { name: "Reload" });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("region", { name: "People" }))
    .toHaveAttribute("aria-busy", "true");
}

// Reloads the people and ends the request with the paused clock. The next rows
// of the reveal wait for timers that the paused clock holds, so the test can
// check the first row before they show.
async function reloadAndLoad() {
  const people = page.getByRole("region", { name: "People" });
  await reload();
  await vi.advanceTimersByTimeAsync(LATENCY);
  await expect.element(people).toHaveAttribute("aria-busy", "false");
  await expect.element(page.getByText("Person 1")).toBeVisible();
}

beforeEach(async ({ onTestFinished }) => {
  await expect.element(page.getByText("Person 24")).toBeVisible();
  await expect.element(page.getByText("Person 2")).toBeVisible();
  // Hold the timers between reveal rows, but let the browser render frames.
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
});

test("reveals the content one row at a time from the top", async () => {
  await reloadAndLoad();
  // The second person is in the next card, below the first person, so it still
  // shows its placeholder.
  await expect.element(page.getByText("Person 2")).not.toBeInTheDocument();
  // The content fades in where its placeholder was.
  expect(getAnimationName("Person 1")).toBe("ui-skeleton-reveal");
  // The last person is below the screen, so it shows with the first row and
  // without a fade.
  await expect.element(page.getByText("Person 24")).toBeInTheDocument();
  expect(getAnimationName("Person 24")).toBe("none");
  await vi.advanceTimersToNextTimerAsync();
  await expect.element(page.getByText("Person 2")).toBeVisible();
});

test("shows the placeholders again when loading restarts during the reveal", async () => {
  await reloadAndLoad();
  await expect.element(page.getByText("Person 2")).not.toBeInTheDocument();
  // The button is enabled as soon as the request ends.
  await reload();
  // The people have no data while they load, so their text is gone even if a
  // part kept its content. The placeholders are hidden from assistive
  // technologies, and only the pending marker tells that they render again.
  expect(page.getByCss("[data-pending]").elements()).not.toHaveLength(0);
  await vi.advanceTimersByTimeAsync(LATENCY);
  await expect.element(page.getByText("Person 2")).toBeVisible();
});

test("replaces the placeholders at once with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  await reloadAndLoad();
  await expect.element(page.getByText("Person 2")).toBeVisible();
  expect(getAnimationName("Person 1")).toBe("none");
});
