import { click, press, q, type } from "@ariakit/test";
import { expect, test } from "vitest";

// https://github.com/ariakit/ariakit/issues/8900
test("blurring on Enter never sends a rejected email", async () => {
  await click(q.textbox("Email"));
  await press.Enter();
  await expect.poll(q.text.lazy("Missing @")).toBeVisible();
  await expect
    .poll(q.status.lazy())
    .toHaveTextContent("Sent: nothing · Failed: 1 · Succeeded: 0");
  // The delayed blur error must not steal focus on a later field change.
  await click(q.button("Add nickname"));
  expect(q.textbox("Nickname")).toBeInTheDocument();
  expect(q.button("Remove nickname")).toHaveFocus();
  // Resetting the failure count on retry still focuses the invalid field.
  await click(q.button("Retry original email"));
  await expect.poll(q.textbox.lazy("Email")).toHaveFocus();
  expect(q.textbox("Email")).toHaveAttribute("aria-invalid", "true");
});

// https://github.com/ariakit/ariakit/issues/8900
test("a delayed blur preserves the controlled submit error", async () => {
  await click(q.button("Control errors and blur immediately"));
  await click(q.button("Control errors and delay blur"));
  await click(q.textbox("Email"));
  await press.Enter();
  await expect.poll(q.text.lazy("Missing @")).toBeVisible();
  await expect
    .poll(q.status.lazy())
    .toHaveTextContent("Sent: nothing · Failed: 1 · Succeeded: 0");
});

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699806
test("an immediate blur accepts a corrected email with controlled errors", async () => {
  await click(q.button("Control errors and blur immediately"));
  const email = q.textbox("Email");
  await click(email);
  await press.Enter();
  await expect
    .poll(q.status.lazy())
    .toHaveTextContent("Sent: nothing · Failed: 1 · Succeeded: 0");
  await click(email);
  await type("@example.com");
  await press.Enter();
  await expect
    .poll(q.status.lazy())
    .toHaveTextContent("Sent: invalid@example.com · Failed: 1 · Succeeded: 1");
});

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699805
test("a cached blur result cannot erase a rejection on either attempt", async () => {
  await click(q.button("Control errors and blur immediately"));
  const email = q.textbox("Email");
  await click(email);
  await type("@taken.example");
  for (const attempt of [1, 2]) {
    await click(email);
    await press.Enter();
    await expect
      .poll(q.status.lazy())
      .toHaveTextContent(`Sent: nothing · Failed: ${attempt} · Succeeded: 0`);
    expect(email).toHaveAttribute("aria-invalid", "false");
  }
});

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699806
test.each(["New address", "Confirmation address"])(
  "restoring %s allows submission with controlled errors",
  async (label) => {
    await click(q.text("Confirm a saved address"));
    await click(q.textbox(label));
    await press.Enter();
    await expect.poll(q.button.lazy("Finish account check")).toBeVisible();
    await type("z");
    await expect.poll(q.text.lazy("Addresses must match")).toBeVisible();
    await type("z");
    await expect.poll(q.text.lazy("Addresses must match")).toBeVisible();
    await press.Backspace();
    await press.Backspace();
    await expect
      .poll(q.textbox.lazy("Confirmation address"))
      .toHaveAttribute("aria-invalid", "false");
    await click(q.button("Finish account check"));
    await expect.poll(q.text.lazy("Address confirmed")).toBeVisible();
  },
);

// https://github.com/ariakit/ariakit/pull/8914#pullrequestreview-6427184446
test("a cached reservation can reject a restored address", async () => {
  await click(q.text("Confirm a saved address"));
  await click(q.checkbox("Check reserved addresses"));
  const confirmation = q.textbox("Confirmation address");
  await click(confirmation);
  await press.Enter();
  await expect.poll(q.button.lazy("Finish account check")).toBeVisible();
  await type("z");
  await click(q.button("Preview reservation"));
  await expect.poll(q.text.lazy("Address reserved")).toBeVisible();
  await click(confirmation);
  await press.Backspace();
  await click(q.button("Finish account check"));
  await expect.poll(q.text.lazy("Confirmation failed")).toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748970
test("changing the address during an account check requires a retry", async () => {
  await click(q.text("Confirm a saved address"));
  await click(q.checkbox("Check reserved addresses"));
  await click(q.textbox("Confirmation address"));
  await press.Enter();
  await expect.poll(q.button.lazy("Finish account check")).toBeVisible();
  await type("z");
  await click(q.button("Finish account check"));
  await expect.poll(q.text.lazy("Confirmation failed")).toBeVisible();
});
