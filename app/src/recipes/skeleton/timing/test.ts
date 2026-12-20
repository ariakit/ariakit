import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows placeholders after 150 ms for at least 200 ms", async () => {
  // The placeholders can stay after the data arrives, so wait for the content.
  await expect
    .element(page.getByRole("button", { name: "Message" }))
    .toBeVisible();
  const times = page.getByRole("definition");
  // A fast request (50 ms) skips the placeholders, so the times below can only
  // come from the medium request that follows.
  await page.getByRole("radio", { name: "Fast" }).click();
  await expect.element(times.nth(0)).toHaveTextContent("Skipped");
  await expect.element(times.nth(1)).toMatchTextContent(/^\d+ ms$/);
  // A medium request (250 ms) shows the placeholders at 150 ms and keeps them
  // until 350 ms, after the data arrives.
  await page.getByRole("radio", { name: "Medium" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Loading contact");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Contact loaded");
  await expect.element(times.nth(1)).toMatchTextContent(/^\d+ ms$/);
  const [placeholders = "", content = ""] = times
    .elements()
    .map((element) => element.textContent);
  const placeholdersTime = Number.parseInt(placeholders, 10);
  const contentTime = Number.parseInt(content, 10);
  // The example starts its clock no later than the delay, so a busy page can
  // only make these times longer. The request ends at 250 ms, so only the
  // minimum duration keeps the content from showing before 350 ms.
  expect(placeholdersTime).toBeGreaterThanOrEqual(150);
  expect(contentTime).toBeGreaterThanOrEqual(150 + 200);
});

// https://github.com/ariakit/ariakit/pull/7993#discussion_r4317370427
test("shows the placeholders for a reload right after the content", async () => {
  await expect
    .element(page.getByRole("button", { name: "Message" }))
    .toBeVisible();
  await page.getByRole("radio", { name: "Slow" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Loading contact");
  // Switch to the medium speed in the same task that shows the content, so the
  // reload starts right after it. A locator click waits for its own checks
  // first, which can take longer than the delay.
  await new Promise<void>((resolve) => {
    const reloadOnContent = () => {
      const buttons = Array.from(document.querySelectorAll("button"));
      const message = buttons.find(
        (button) =>
          button.textContent === "Message" && !button.closest("[aria-hidden]"),
      );
      if (!message) return;
      observer.disconnect();
      const medium = document.querySelector<HTMLInputElement>(
        "input[type='radio'][value='250']",
      );
      medium?.click();
      resolve();
    };
    const observer = new MutationObserver(reloadOnContent);
    observer.observe(document.body, { childList: true, subtree: true });
    // The content may already show on a slow runner.
    reloadOnContent();
  });
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Loading contact");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Contact loaded");
  const times = page.getByRole("definition");
  await expect.element(times.nth(1)).toMatchTextContent(/^\d+ ms$/);
  // Content has no minimum duration, so the delay starts with the reload. The
  // request ends at 250 ms, after the 150 ms delay, so the placeholders must
  // show.
  await expect.element(times.nth(0)).toMatchTextContent(/^\d+ ms$/);
});

test("skips the placeholders when the request is fast", async () => {
  // The placeholders can stay after the data arrives, so wait for the content.
  await expect
    .element(page.getByRole("button", { name: "Message" }))
    .toBeVisible();
  // The first request (250 ms) shows the placeholders, so "Skipped" below can
  // only come from the fast request.
  const times = page.getByRole("definition");
  await expect.element(times.nth(0)).toMatchTextContent(/^\d+ ms$/);
  await page.getByRole("radio", { name: "Fast" }).click();
  // The fast request (50 ms) ends before the 150 ms delay, so the loading
  // status can change back before an assertion sees it. The timeline keeps the
  // result.
  await expect.element(times.nth(0)).toHaveTextContent("Skipped");
  await expect.element(times.nth(1)).toMatchTextContent(/^\d+ ms$/);
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Contact loaded");
});

// The slow request takes 1.5 seconds.
const timeout = 3000;

test("names each speed by its label and describes it by its latency", async () => {
  await expect
    .element(page.getByRole("radio", { name: "Fast" }))
    .toHaveAccessibleDescription("50 ms");
  await expect
    .element(page.getByRole("radio", { name: "Medium" }))
    .toHaveAccessibleDescription("250 ms");
  await expect
    .element(page.getByRole("radio", { name: "Slow" }))
    .toHaveAccessibleDescription("1500 ms");
});

test("hides the previous contact while it reloads", async () => {
  await expect
    .element(page.getByRole("button", { name: "Message" }), { timeout })
    .toBeInTheDocument();
  await page.getByRole("radio", { name: "Slow" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Loading contact");
  await expect
    .element(page.getByRole("button", { name: "Message" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Message" }), { timeout })
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Contact loaded");
});
