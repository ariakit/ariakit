import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

const form = page.getByRole("form", { name: "Add a participant" });
const name = form.getByRole("textbox", { name: "Name" });
const email = form.getByRole("textbox", { name: "Email" });
const submit = form.getByRole("button", { name: "Add" });
const status = form.getByRole("status");

test("adds a participant with the keyboard and resets", async () => {
  await userEvent.tab();
  await expect.element(name).toHaveFocus();
  await userEvent.keyboard("Marta{Tab}marta@example.com{Enter}");
  await expect
    .element(status)
    .toHaveTextContent("marta@example.com was added.");
  await expect.element(name).toHaveValue("");
  await expect.element(email).toHaveValue("");
  await expect.element(name).toHaveAttribute("aria-invalid", "false");
});

// https://github.com/ariakit/ariakit/pull/9326#discussion_r5113759659
test("changes the status for a second participant with the same name", async () => {
  await name.fill("Marta");
  await email.fill("marta@example.com");
  await submit.click();
  await expect
    .element(status)
    .toHaveTextContent("marta@example.com was added.");
  await expect.element(name).toHaveValue("");
  await name.fill("Marta");
  await email.fill("marta.silva@example.com");
  await submit.click();
  await expect
    .element(status)
    .toHaveTextContent("marta.silva@example.com was added.");
});

test("shows the errors on submit and moves focus to the first one", async () => {
  await submit.click();
  await expect.element(name).toHaveFocus();
  await expect.element(name).toHaveAttribute("aria-invalid", "true");
  await expect.element(name).toHaveAccessibleDescription(/fill out/);
  await expect.element(email).toHaveAttribute("aria-invalid", "true");
  await userEvent.keyboard("Marta");
  await expect.element(name).toHaveAttribute("aria-invalid", "false");
  await expect.element(name).toHaveAccessibleDescription("");
  await submit.click();
  await expect.element(email).toHaveFocus();
  await expect.element(status).toHaveTextContent("");
});

test("shows an error after the focus leaves a wrong email address", async () => {
  await email.click();
  await userEvent.keyboard("marta");
  await expect.element(email).toHaveValue("marta");
  // Typing validates the form, which ends on the next frame and has no visible
  // result here, so an early check could pass before a wrong error shows.
  await flushFrames();
  await expect.element(email).toHaveAttribute("aria-invalid", "false");
  await userEvent.tab();
  await expect.element(email).toHaveAttribute("aria-invalid", "true");
  await expect.element(email).toHaveAccessibleDescription(/@/);
});
