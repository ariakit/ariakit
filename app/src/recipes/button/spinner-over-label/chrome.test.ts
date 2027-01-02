import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("names the button while the spinner takes the place of the label", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const email = page.getByRole("textbox", { name: "Email" });
  const subscribe = page.getByRole("button", { name: "Subscribe" });
  const subscribing = page.getByRole("button", { name: "Subscribing…" });
  // One click is enough to see the spinner.
  await expect.element(email).toHaveValue("marta@example.com");
  const emailBox = getBox(email).toJSON();
  const buttonBox = getBox(subscribe).toJSON();
  const form = page.getByCss("form");
  const formBox = getBox(form).toJSON();
  const status = page.getByRole("status");
  await expect.element(status).toHaveTextContent("");

  await subscribe.click();
  await expect.element(subscribing).toHaveAttribute("aria-disabled", "true");
  await expect.element(subscribing).toHaveFocus();
  await expect.element(subscribing.getByText("Subscribe")).not.toBeVisible();
  expect(getBox(subscribing).toJSON()).toEqual(buttonBox);
  expect(getBox(email).toJSON()).toEqual(emailBox);
  expect(getBox(form).toJSON()).toEqual(formBox);

  await vi.advanceTimersByTimeAsync(1500);
  await expect.element(subscribe).not.toHaveAttribute("aria-disabled");
  await expect
    .element(status)
    .toHaveTextContent("Check your inbox to confirm.");
  expect(getBox(subscribe).toJSON()).toEqual(buttonBox);
  expect(getBox(email).toJSON()).toEqual(emailBox);
  expect(getBox(form).toJSON()).toEqual(formBox);
});
