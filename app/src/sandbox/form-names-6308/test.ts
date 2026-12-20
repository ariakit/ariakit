import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6308
test("inspecting a form.names.* value resolves to an object tag instead of throwing", async () => {
  // `Object.prototype.toString.call(name)` probes `Symbol.toStringTag`, which
  // must resolve gracefully so the call returns an `[object …]` tag instead of
  // throwing "Cannot convert a Symbol value to a string" (the fix yields
  // "[object Object]", a coercing workaround "[object String]").
  await page.getByRole("button", { name: "Inspect field name" }).click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent(/^\[object \w+\]$/);
});

// The error boundary catches the invalid React child. Symbol coercion would
// fail earlier, while React tries to read its iterator.
// https://github.com/ariakit/ariakit/issues/6308
test("rendering a raw form.names.* value does not crash with a Symbol coercion error", async () => {
  using error = vi.spyOn(console, "error").mockImplementation(() => {});
  await page.getByRole("button", { name: "Show field name" }).click();
  const submittedAs = page.getByText(/This value is submitted as/);
  await expect.element(submittedAs).toBeVisible();
  await expect
    .element(submittedAs)
    .not.toMatchTextContent("Cannot convert a Symbol value to a string");
  // Only React's invalid-child error and its boundary report are expected.
  for (const args of error.mock.calls) {
    expect(args.join(" ")).toMatch(
      /Objects are not valid as a React child|The above error occurred in the <code> component/,
    );
  }
});
