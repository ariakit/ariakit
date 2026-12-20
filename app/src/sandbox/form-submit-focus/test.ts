import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function button(name: string) {
  return page.getByRole("button", { name });
}

function textbox(name: string) {
  return page.getByRole("textbox", { name });
}

// Fails with Enter in the email field, which stays valid. The rejected phone
// field isn't mounted.
async function failSubmission() {
  await textbox("Email").fill("jane@example.com");
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("Failed submissions: 1")).toBeVisible();
  await expect
    .element(page.getByText("Add a phone number to sign up"))
    .toBeVisible();
  await expect
    .element(textbox("Email"))
    .toHaveAttribute("aria-invalid", "false");
}

async function clearEmail() {
  await textbox("Email").fill("");
  await userEvent.tab();
  await expect
    .element(textbox("Email"))
    .toHaveAttribute("aria-invalid", "true");
}

// Leaves the color group without a choice, so it becomes invalid.
async function leaveColors() {
  page.getByRole("radio", { name: "Red" }).element().focus();
  await userEvent.tab();
  await expect.element(page.getByText("Pick a color")).toBeVisible();
}

test("mounting a field after the email becomes invalid keeps focus on the button", async () => {
  await failSubmission();
  await clearEmail();

  await button("Edit nickname").click();
  await expect.element(textbox("Nickname")).toBeVisible();
  await expect.element(button("Edit nickname")).toHaveFocus();
});

test("a rejected field that was already mounted does not take focus later", async () => {
  // The submission rejects the email but doesn't mark it as invalid, because
  // the form has no value for it.
  await button("Sign up").click();
  await expect.element(page.getByText("Failed submissions: 1")).toBeVisible();
  await expect
    .element(textbox("Email"))
    .toHaveAttribute("aria-invalid", "false");
  await textbox("Email").click();
  await userEvent.tab();
  await expect
    .element(textbox("Email"))
    .toHaveAttribute("aria-invalid", "true");

  await button("Edit nickname").click();
  await expect.element(textbox("Nickname")).toBeVisible();
  await expect.element(button("Edit nickname")).toHaveFocus();
});

test("a new radio in a rejected group that was already mounted does not take focus", async () => {
  await button("Save color").click();
  await expect.element(page.getByText("Failed color changes: 1")).toBeVisible();
  await expect.element(button("Save color")).toHaveFocus();
  await leaveColors();

  await expect.element(button("More colors")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("radio", { name: "Green" }))
    .toHaveAttribute("aria-invalid", "true");
  await expect.element(button("More colors")).toHaveFocus();
});

test("a rejected group that mounts again does not take focus", async () => {
  await button("Save color").click();
  await expect.element(page.getByText("Failed color changes: 1")).toBeVisible();
  await leaveColors();

  await button("Toggle colors").click();
  await expect
    .element(page.getByRole("radio", { name: "Red" }))
    .not.toBeInTheDocument();
  await button("Toggle colors").click();
  await expect
    .element(page.getByRole("radio", { name: "Red" }))
    .toHaveAttribute("aria-invalid", "true");
  await expect.element(button("Toggle colors")).toHaveFocus();
});

test("a rejected group that becomes invalid after it mounts does not take focus", async () => {
  await button("Toggle colors").click();
  await button("Save color").click();
  await expect.element(page.getByText("Failed color changes: 1")).toBeVisible();
  await button("Toggle colors").click();
  await expect
    .element(page.getByRole("radio", { name: "Red" }))
    .toHaveAttribute("aria-invalid", "false");
  await leaveColors();

  await expect.element(button("More colors")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("radio", { name: "Green" }))
    .toHaveAttribute("aria-invalid", "true");
  await expect.element(button("More colors")).toHaveFocus();
});

test("a field that a later edit rejects does not take focus when it mounts", async () => {
  await failSubmission();
  await textbox("Email").fill("team@example.com");
  await expect
    .element(page.getByText("Add a nickname for a team email"))
    .toBeVisible();

  await button("Edit nickname").click();
  await expect
    .element(textbox("Nickname"))
    .toHaveAttribute("aria-invalid", "true");
  await expect.element(button("Edit nickname")).toHaveFocus();
});

test("a later submission without a submit event keeps focus on the button", async () => {
  await failSubmission();
  await clearEmail();

  await button("Save draft").click();
  await expect.element(page.getByText("Failed submissions: 2")).toBeVisible();
  await expect.element(button("Save draft")).toHaveFocus();
});

test("a later submission without a submit event keeps focus when it reveals the rejected field", async () => {
  await failSubmission();

  await button("Save draft").click();
  await expect.element(page.getByText("Failed submissions: 2")).toBeVisible();
  await expect.element(textbox("Phone")).toBeVisible();
  await expect.element(button("Save draft")).toHaveFocus();
});

test("a submission without a submit event keeps focus on the button after a success", async () => {
  await failSubmission();
  await button("Edit phone").click();
  await textbox("Phone").fill("1");
  await userEvent.keyboard("{Enter}");
  // The form resets after the successful submission.
  await expect.element(page.getByText("Failed submissions: 0")).toBeVisible();
  await textbox("Email").fill("jane@example.com");
  await clearEmail();

  await button("Save draft").click();
  await expect.element(page.getByText("Failed submissions: 1")).toBeVisible();
  await expect.element(button("Save draft")).toHaveFocus();
});

test("the rejected field takes focus when it mounts after the submission", async () => {
  await failSubmission();

  await button("Edit phone").click();
  await expect.element(textbox("Phone")).toHaveFocus();
});

test("the rejected field takes focus when it mounts after the email changes", async () => {
  await failSubmission();
  await textbox("Email").fill("john@example.com");

  await button("Edit phone").click();
  await expect.element(textbox("Phone")).toHaveFocus();
});

test("the rejected field takes focus when it reuses the input of another field", async () => {
  await failSubmission();
  await button("Edit nickname").click();
  await expect.element(textbox("Nickname")).toBeVisible();
  await expect.element(button("Edit nickname")).toHaveFocus();

  await button("Edit phone").click();
  await expect.element(textbox("Phone")).toHaveFocus();
});

test("a rejected field that was registered before it mounts takes focus", async () => {
  await button("Save username").click();
  await expect.element(page.getByText(/Pending requests: 1/)).toBeVisible();
  await button("Finish oldest request").click();
  await expect.element(page.getByText(/Pending requests: 1/)).toBeVisible();
  await button("Finish oldest request").click();
  await expect.element(page.getByText(/Failed saves: 1/)).toBeVisible();

  await button("Enter password").click();
  await expect.element(textbox("Password")).toHaveFocus();
});

test("the first invalid field takes focus when a second submission fails", async () => {
  await failSubmission();
  await clearEmail();

  await button("Sign up").click();
  await expect.element(page.getByText("Failed submissions: 2")).toBeVisible();
  await expect.element(textbox("Email")).toHaveFocus();
});

test("the first invalid field in the document takes focus when an unmounted field is registered", async () => {
  await button("Edit company").click();
  await button("Save company").click();
  await expect
    .element(page.getByText("Failed company changes: 1"))
    .toBeVisible();
  await expect.element(textbox("City")).toHaveAttribute("aria-invalid", "true");
  await expect.element(textbox("Company")).toHaveFocus();
});

test("the first late field in the document takes focus when an unmounted field is registered", async () => {
  await button("Save company").click();
  await expect
    .element(page.getByText("Failed company changes: 1"))
    .toBeVisible();

  await button("Edit company").click();
  await expect.element(textbox("City")).toHaveAttribute("aria-invalid", "true");
  await expect.element(textbox("Company")).toHaveFocus();
});

test("the rejected field takes focus when an overlapping submission failed before", async () => {
  // The first submission passes the check and waits for the save.
  await button("Save username").click();
  await expect.element(page.getByText(/Pending requests: 1/)).toBeVisible();
  await button("Finish oldest request").click();
  await expect.element(page.getByText(/Pending requests: 1/)).toBeVisible();

  // The second submission waits for the check of a taken username.
  await textbox("Username").fill("marta");
  await button("Save username").click();
  await expect.element(page.getByText(/Pending requests: 2/)).toBeVisible();

  await button("Finish oldest request").click();
  await expect.element(page.getByText(/Failed saves: 1/)).toBeVisible();
  await expect.element(button("Finish oldest request")).toHaveFocus();

  await button("Finish oldest request").click();
  await expect.element(page.getByText(/Failed saves: 2/)).toBeVisible();
  await expect.element(textbox("Username")).toHaveFocus();
});

test("a late field that already took focus does not take it again when an overlapping submission fails", async () => {
  // The first submission passes the check and waits for the save.
  await button("Save username").click();
  await expect.element(page.getByText(/Pending requests: 1/)).toBeVisible();
  await button("Finish oldest request").click();
  await expect.element(page.getByText(/Pending requests: 1/)).toBeVisible();
  await button("Save username").click();
  await expect.element(page.getByText(/Pending requests: 2/)).toBeVisible();

  // The save rejects the password, which takes focus when it mounts.
  await button("Finish oldest request").click();
  await expect.element(page.getByText(/Failed saves: 1/)).toBeVisible();
  await button("Enter password").click();
  await expect.element(textbox("Password")).toHaveFocus();

  // The second submission fails because of the same error.
  await button("Finish oldest request").click();
  await expect.element(page.getByText(/Failed saves: 2/)).toBeVisible();
  await expect.element(button("Finish oldest request")).toHaveFocus();
});
