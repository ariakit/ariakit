import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8900
  test("blurring on Enter never sends a rejected email", async ({ q }) => {
    const email = q.textbox("Email");
    await email.click();
    await email.press("Enter");
    await test.expect(q.text("Missing @")).toBeVisible();
    await test
      .expect(q.status())
      .toHaveText("Sent: nothing · Failed: 1 · Succeeded: 0");
    // The delayed blur error must not steal focus on a later field change.
    await q.button("Add nickname").click();
    await test.expect(q.textbox("Nickname")).toBeVisible();
    await test.expect(q.button("Remove nickname")).toBeFocused();
    // Resetting the failure count on retry still focuses the invalid field.
    await q.button("Retry original email").click();
    await test.expect(email).toBeFocused();
    await test.expect(email).toHaveAttribute("aria-invalid", "true");
  });

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748983
  test("reset during a retry still focuses the invalid field", async ({
    page,
    q,
  }) => {
    const email = q.textbox("Email");
    const failure = "Sent: nothing · Failed: 1 · Succeeded: 0";
    await email.press("Enter");
    await test.expect(q.status()).toHaveText(failure);
    await test.expect(q.text("Missing @")).toBeVisible();
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 1000);
    await q.button("Save").click();
    await q.button("Reset").click();
    await test
      .expect(q.status())
      .toHaveText("Sent: nothing · Failed: 0 · Succeeded: 0");
    await page.clock.runFor(100);
    await page.clock.resume();
    await test.expect(q.status()).toHaveText(failure);
    await test.expect(email).toHaveAttribute("aria-invalid", "true");
    await test.expect(email).toBeFocused();
  });

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748983
  test("reset retires a completed failure waiting for a field", async ({
    q,
  }) => {
    const email = q.textbox("Email");
    await email.fill("invalid@profile.example");
    await email.press("Enter");
    await test
      .expect(q.status())
      .toHaveText("Sent: nothing · Failed: 1 · Succeeded: 0");
    await test.expect(q.text("Nickname required")).toBeVisible();
    await q.button("Reset").click();
    await email.press("Tab");
    await test.expect(q.text("Missing @")).toBeVisible();
    await q.button("Add nickname").click();
    await test.expect(q.textbox("Nickname")).toBeVisible();
    await test.expect(q.button("Remove nickname")).toBeFocused();
  });

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748983
  test("a validator that throws still focuses the invalid field", async ({
    page,
    q,
  }) => {
    const email = q.textbox("Email");
    await email.fill("offline@example.com");
    const error = page.waitForEvent("pageerror");
    await q.button("Save").click();
    await test
      .expect(error)
      .resolves.toHaveProperty("message", "Email service unavailable");
    await test.expect(q.text("Could not check email")).toBeVisible();
    await test.expect(email).toBeFocused();
  });

  // https://github.com/ariakit/ariakit/issues/8900
  test("a delayed blur preserves the controlled submit error", async ({
    q,
  }) => {
    await q.button("Control errors and blur immediately").click();
    await q.button("Control errors and delay blur").click();
    await q.textbox("Email").press("Enter");
    await test.expect(q.text("Missing @")).toBeVisible();
    await test
      .expect(q.status())
      .toHaveText("Sent: nothing · Failed: 1 · Succeeded: 0");
  });

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699802
  test("a delayed blur check ignores a corrected email", async ({
    page,
    q,
  }) => {
    const email = q.textbox("Email");
    await email.click();
    // Keep the first blur check pending until the corrected form submits.
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 1000);
    await email.press("Tab");
    await email.fill("ada@example.com");
    await email.press("Enter");
    // Advance past both blur checks and the submission frame.
    await page.clock.runFor(100);
    await page.clock.resume();
    await test.expect(q.text("Missing @")).toHaveCount(0);
    await test
      .expect(q.status())
      .toHaveText("Sent: ada@example.com · Failed: 0 · Succeeded: 1");
  });

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699806
  test("an immediate blur accepts a corrected email with controlled errors", async ({
    q,
  }) => {
    await q.button("Control errors and blur immediately").click();
    const email = q.textbox("Email");
    await email.press("Enter");
    await test
      .expect(q.status())
      .toHaveText("Sent: nothing · Failed: 1 · Succeeded: 0");
    await email.fill("ada@example.com");
    await email.press("Enter");
    await test
      .expect(q.status())
      .toHaveText("Sent: ada@example.com · Failed: 1 · Succeeded: 1");
  });

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699805
  test("a cached blur result cannot erase a rejection on either attempt", async ({
    q,
  }) => {
    await q.button("Control errors and blur immediately").click();
    const email = q.textbox("Email");
    await email.fill("ada@taken.example");
    for (const attempt of [1, 2]) {
      await email.press("Enter");
      await test
        .expect(q.status())
        .toHaveText(`Sent: nothing · Failed: ${attempt} · Succeeded: 0`);
      await test.expect(q.text("Email already registered")).toHaveCount(0);
    }
  });

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699806
  for (const label of ["New address", "Confirmation address"]) {
    test(`restoring ${label} allows submission with controlled errors`, async ({
      q,
    }) => {
      await q.text("Confirm a saved address").click();
      const address = q.textbox(label);
      await address.press("Enter");
      await test.expect(q.button("Finish account check")).toBeVisible();
      await address.fill("ada@example.co");
      await test.expect(q.text("Addresses must match")).toBeVisible();
      // React can reapply the first error after the next edit.
      await address.fill("ada@example.c");
      await test.expect(q.text("Addresses must match")).toBeVisible();
      await address.fill("ada@example.com");
      await test.expect(q.text("Addresses must match")).toHaveCount(0);
      await q.button("Finish account check").click();
      await test.expect(q.text("Address confirmed")).toBeVisible();
    });
  }

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748969
  test("an unmounted draft cannot reject a saved address", async ({ q }) => {
    await q.text("Replace an email draft").click();
    await q.button("Use saved email instead").click();
    await test.expect(q.text("Saved ada@example.com")).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748979
  for (const action of ["restoring", "trimming", "dismissing"]) {
    test(`a cached reservation can reject an address after ${action}`, async ({
      q,
    }) => {
      await q.text("Confirm a saved address").click();
      await q.checkbox("Check reserved addresses").check();
      const confirmation = q.textbox("Confirmation address");
      await confirmation.press("Enter");
      await test.expect(q.button("Finish account check")).toBeVisible();
      if (action === "trimming") {
        await confirmation.fill("ada@example.com ");
      } else {
        if (action === "restoring") {
          await confirmation.fill("ada@example.co");
        }
        await q.button("Preview reservation").click();
        await test.expect(q.text("Address reserved")).toBeVisible();
        if (action === "restoring") {
          await confirmation.fill("ada@example.com");
        } else {
          await q.button("Dismiss preview").click();
        }
      }
      await q.button("Finish account check").click();
      await test.expect(confirmation).toHaveValue("ada@example.com");
      await test.expect(q.text("Confirmation failed")).toBeVisible();
      await test.expect(q.text("Address confirmed")).toHaveCount(0);
    });
  }

  // https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748970
  test("changing the address during an account check requires a retry", async ({
    q,
  }) => {
    await q.text("Confirm a saved address").click();
    await q.checkbox("Check reserved addresses").check();
    const confirmation = q.textbox("Confirmation address");
    await confirmation.press("Enter");
    await test.expect(q.button("Finish account check")).toBeVisible();
    await confirmation.fill("ada@example.co");
    await q.button("Finish account check").click();
    await test.expect(q.text("Confirmation failed")).toBeVisible();
    await test.expect(q.text("Address confirmed")).toHaveCount(0);
  });

  // https://github.com/ariakit/ariakit/pull/8914#pullrequestreview-6427438231
  test("a retry doesn't display the previous failure while submitting", async ({
    page,
    q,
  }) => {
    await q.text("Confirm a saved address").click();
    const reservations = q.checkbox("Check reserved addresses");
    await reservations.check();
    const confirm = q.button("Confirm");
    const finish = q.button("Finish account check");
    await confirm.click();
    await finish.click();
    await test.expect(q.text("Confirmation failed")).toBeVisible();
    await reservations.uncheck();
    await confirm.click();
    await test.expect(finish).toBeVisible();
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 1000);
    await finish.click();
    await test.expect(finish).toHaveCount(0);
    await test.expect(q.text("Confirmation failed")).toHaveCount(0);
    await page.clock.runFor(100);
    await page.clock.resume();
    await test.expect(q.text("Address confirmed")).toBeVisible();
  });
});
