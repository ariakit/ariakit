import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("restores data-enter after a no-transition close", async () => {
  const section = page.getByRole("region", { name: "No transition" });
  const content = section.getByText("No transition content");

  await expect.element(content).not.toBeVisible();
  await expect.element(section).toHaveAttribute("data-animated-state", "true");

  await section.getByRole("button", { name: "Toggle No transition" }).click();
  await expect.element(content).toBeVisible();
  await expect.element(content).toHaveAttribute("data-enter", "true");
  await expect.element(section).toHaveAttribute("data-animated-state", "false");
  await expect
    .element(section)
    .toHaveAttribute("data-animating-state", "false");

  await section.getByRole("button", { name: "Toggle No transition" }).click();
  await expect.element(content).not.toBeVisible();
  await expect.element(content).not.toHaveAttribute("data-enter");
  await expect.element(section).toHaveAttribute("data-mounted-state", "false");

  await section.getByRole("button", { name: "Toggle No transition" }).click();
  await expect.element(content).toBeVisible();
  await expect.element(content).toHaveAttribute("data-enter", "true");
});

test("unmounts immediately after no-transition enter detection", async () => {
  const section = page.getByRole("region", { name: "Unmount on hide" });
  const content = section.getByText("Unmounted no transition content");

  await expect.element(content).not.toBeInTheDocument();

  await section.getByRole("button", { name: "Toggle Unmount on hide" }).click();
  await expect.element(content).toBeVisible();
  await expect.element(content).toHaveAttribute("data-enter", "true");
  await expect.element(section).toHaveAttribute("data-animated-state", "false");
  await expect
    .element(section)
    .toHaveAttribute("data-animating-state", "false");

  await section.getByRole("button", { name: "Toggle Unmount on hide" }).click();
  await expect.element(content).not.toBeInTheDocument();
  await expect.element(section).toHaveAttribute("data-mounted-state", "false");
  await expect
    .element(section)
    .toHaveAttribute("data-animating-state", "false");

  await section.getByRole("button", { name: "Toggle Unmount on hide" }).click();
  await expect.element(content).toBeVisible();
  await expect.element(content).toHaveAttribute("data-enter", "true");
  await expect.element(section).toHaveAttribute("data-animated-state", "false");
});

// See https://github.com/ariakit/ariakit/issues/6220
test("unmounts at the longest per-property end time, not max delay + max duration", async () => {
  const section = page.getByRole("region", {
    name: "Mixed transition and animation",
  });
  const content = section.getByText("Animated content");
  const toggle = section.getByRole("button", {
    name: "Toggle Mixed transition and animation",
  });

  await expect.element(content).not.toBeInTheDocument();

  await toggle.click();
  await expect.element(content).toBeVisible();
  await expect.element(content).toHaveAttribute("data-enter", "true");
  await expect
    .element(section)
    .toHaveAttribute("data-animating-state", "false");

  // Hide it and measure how long the content stays mounted. The content has a
  // transition (delay 500ms + duration 10ms = ends at 510ms; see style.css) and
  // a leave animation (delay 0ms + duration 300ms = ends at 300ms), so the
  // longest per-property end time is 510ms. The buggy timeout was max(delays) +
  // max(durations) = 500 + 300 = 800ms, keeping the content mounted ~290ms too
  // long. Start the timer and click in the same task so the measurement
  // excludes the time it takes to send the click command to the browser.
  const region = section.element();
  const button = toggle.element();
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error("Expected a toggle button");
  }
  const unmountDelay = await new Promise<number>((resolve) => {
    let start = 0;
    const observer = new MutationObserver(() => {
      if (!region.querySelector(".content")) {
        observer.disconnect();
        resolve(performance.now() - start);
      }
    });
    observer.observe(region, { childList: true, subtree: true });
    start = performance.now();
    button.click();
  });

  // The content should unmount close to 510ms, not 800ms. 700ms sits well
  // between the two so the assertion fails on the buggy timeout and passes on
  // the fix, with margin for setTimeout/requestAnimationFrame jitter.
  expect(unmountDelay).toBeLessThan(700);
  // Sanity check: it still waited for the real animation rather than unmounting
  // immediately.
  expect(unmountDelay).toBeGreaterThan(400);

  await expect.element(content).not.toBeInTheDocument();
  await expect.element(section).toHaveAttribute("data-mounted-state", "false");
});

// See https://github.com/ariakit/ariakit/issues/6220
test("treats a duration with animation-name: none as no animation", async () => {
  const section = page.getByRole("region", {
    name: "No animation with duration",
  });
  const content = section.getByText("No animation content");
  const toggle = section.getByRole("button", {
    name: "Toggle No animation with duration",
  });

  await expect.element(content).not.toBeInTheDocument();

  await toggle.click();
  await expect.element(content).toBeVisible();
  await expect.element(section).toHaveAttribute("data-animated-state", "false");
  await expect
    .element(section)
    .toHaveAttribute("data-animating-state", "false");

  await toggle.click();
  await expect.element(content).not.toBeInTheDocument();
  await expect.element(section).toHaveAttribute("data-mounted-state", "false");
});
