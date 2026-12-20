import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("does not throw when a focusout has a non-Node relatedTarget", async () => {
  const errors: string[] = [];
  const trackError = (event: ErrorEvent) => errors.push(event.message);
  window.addEventListener("error", trackError);
  onTestFinished(() => window.removeEventListener("error", trackError));

  // Focusing the disclosure shows it and attaches its global focusout listener
  // to the document; pressing Enter then opens the hovercard. Waiting for the
  // hovercard content confirms that flow completed before we dispatch below.
  page.getByRole("button", { name: "More details" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByText("Toolkit for building accessible web apps."))
    .toBeVisible();

  // A focusout whose relatedTarget is a non-Node EventTarget (such as one
  // dispatched on window or an XMLHttpRequest) used to make the listener call
  // `contains()` on it and throw a TypeError. See
  // https://github.com/ariakit/ariakit/issues/5156

  document.dispatchEvent(
    new FocusEvent("focusout", {
      bubbles: true,
      relatedTarget: new EventTarget(),
    }),
  );

  expect(errors).toEqual([]);
});
