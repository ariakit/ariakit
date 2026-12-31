import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function button(name: string) {
  return page.getByRole("button", { name });
}

test("describes the email with its error, field help and privacy note", async () => {
  const email = page.getByRole("textbox", { name: "Email" });
  const help = "Work address. Only the recipient can use this invitation.";
  await expect.element(page.getByRole("form")).toHaveAttribute("novalidate");
  await page.getByText("Email", { exact: true }).click();
  await expect.element(email).toHaveFocus();
  await expect.element(page.getByRole("alert")).toHaveTextContent("");

  const input = email.element();
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("Missing email");
  }
  const message = input.validationMessage;
  await userEvent.tab();
  await expect.element(email).toHaveAttribute("aria-invalid", "true");
  await expect.element(page.getByRole("alert")).toHaveTextContent(message);
  await expect.element(email).toHaveAccessibleDescription(`${message} ${help}`);

  await email.fill("ada@example.com");
  await expect.element(page.getByRole("alert")).toHaveTextContent("");
  await button("Reset").click();
  await expect.element(email).toHaveValue("");
  await expect.element(email).toHaveAttribute("aria-invalid", "false");
});

test("protects a locked draft and clears it when the form closes", async () => {
  const email = page.getByRole("textbox", { name: "Email" });
  await email.fill("ada@example.com");
  await button("Lock draft").click();
  await button("Reset").click();
  await expect.element(email).toHaveValue("ada@example.com");
  await button("Send").click();
  await expect.element(button("Send")).not.toHaveAttribute("aria-disabled");
  await expect.element(email).toHaveValue("ada@example.com");

  await button("Close").click();
  await expect.element(email).not.toBeInTheDocument();
  await button("New invitation").click();
  await expect.element(email).toHaveValue("");
});

test("confirms only the new invitation after the previous form closes", async () => {
  const email = page.getByRole("textbox", { name: "Email" });
  await button("Close").click();
  await button("New invitation").click();
  await email.fill("ada@example.com");
  await button("Send").click();
  const confirm = button("Confirm invitation to ada@example.com");
  await expect.element(confirm).toBeVisible();
  await expect.element(button("Send")).toHaveAttribute("aria-disabled", "true");
  await expect.element(button("Reset")).toBeDisabled();

  await confirm.click();
  await expect
    .element(page.getByRole("status", { name: "Last recipient" }))
    .toHaveTextContent("ada@example.com");
  await expect.element(email).toHaveValue("");
  await expect.element(button("Reset")).toBeEnabled();
});
