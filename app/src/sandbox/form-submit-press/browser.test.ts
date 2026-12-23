import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { center } from "#app/test-utils/browser/pointer.ts";

// A real press takes time. Without the delay, Firefox releases the button
// before the page can move.
const press = { delay: 80 };

function getForm(name: string) {
  const form = page.getByRole("form", { name });
  return {
    email: form.getByRole("textbox", { name: "Email" }),
    submit: form.getByRole("button"),
    terms: form.getByRole("link", { name: "Terms" }),
    error: form.getByRole("alert"),
    result: form.getByText(/^Succeeded/),
  };
}

test("the first click on the submit button submits when the error appears on blur", async () => {
  const { email, submit, result } = getForm("Sign up");
  await email.click();
  await userEvent.keyboard("jane");
  await expect.element(email).toHaveAttribute("aria-invalid", "false");

  await submit.click(press);
  await expect.element(result).toHaveTextContent("Succeeded: 0 | Failed: 1");
  await expect.element(email).toHaveAttribute("aria-invalid", "true");
  await expect.element(email).toHaveFocus();
});

test("the first click on the submit button submits when the error disappears on blur", async () => {
  const { email, submit, error, result } = getForm("Invite");
  await email.click();
  await userEvent.keyboard("jane{Enter}");
  await expect.element(result).toHaveTextContent("Succeeded: 0 | Failed: 1");
  await userEvent.keyboard("jane@example.com");
  await expect.element(error).toMatchTextContent("Enter your work email");

  await submit.click(press);
  await expect.element(result).toHaveTextContent("Succeeded: 1 | Failed: 1");
});

// https://github.com/ariakit/ariakit/pull/8990#discussion_r5026983491
test("the first click on the submit button submits when a modifier key is pressed during the press", async () => {
  const { email, submit, result } = getForm("Sign up");
  await email.click();
  await userEvent.keyboard("jane");

  // With a target instead of coordinates, the pointer would follow the button.
  const coords = center(submit);
  await userEvent.pointer({ coords, keys: "[MouseLeft>]" });
  await userEvent.keyboard("{Shift}");
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(result).toHaveTextContent("Succeeded: 0 | Failed: 1");
});

test("the error appears when the press ends outside the submit button", async () => {
  const { email, submit, error, result } = getForm("Sign up");
  await email.click();
  await userEvent.keyboard("jane");

  await userEvent.dragAndDrop(submit, result);
  await expect.element(error).toMatchTextContent("Enter your work email");
  await expect.element(result).toHaveTextContent("Succeeded: 0 | Failed: 0");
});

test("the error appears when the press ends with a native drag", async () => {
  const { email, terms, error, result } = getForm("Sign up");
  await email.click();
  await userEvent.keyboard("jane");

  await userEvent.dragAndDrop(terms, result);
  await expect.element(error).toMatchTextContent("Enter your work email");
});

// https://github.com/ariakit/ariakit/pull/8990#discussion_r5009149136
test("a shared error shows the message of the newly focused field during the press", async () => {
  const form = page.getByRole("form", { name: "Profile" });
  const error = form.getByRole("alert");
  await form.getByRole("button", { name: "Save" }).click();
  await expect.element(error).toHaveTextContent("Enter your name.");

  let released = false;
  const onMouseUp = () => {
    released = true;
  };
  window.addEventListener("mouseup", onMouseUp, true);
  onTestFinished(() => window.removeEventListener("mouseup", onMouseUp, true));

  const expectErrorDuringPress = async () => {
    await expect.element(error).toHaveTextContent("Enter your username.");
    expect(released).toBe(false);
  };
  // The press is long enough to check the message before the release.
  await Promise.all([
    form.getByRole("textbox", { name: "Username" }).click({ delay: 1000 }),
    expectErrorDuringPress(),
  ]);
});
