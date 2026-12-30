import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("sends the message with Enter and keeps lines from Shift+Enter", async () => {
  const message = page.getByRole("textbox", { name: "Message" });
  const messages = page
    .getByRole("list", { name: "Messages" })
    .getByRole("listitem");
  await message.click();
  await userEvent.keyboard("On it");
  await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
  await expect.element(message).toHaveValue("On it\n");
  await userEvent.keyboard("Sending by 11");
  await expect.element(messages).toHaveLength(3);
  await userEvent.keyboard("{Enter}");
  await expect.element(messages).toHaveLength(4);
  await expect
    .element(messages.last())
    .toHaveTextContent("On it Sending by 11");
  await expect.element(message).toHaveValue("");
  await expect.element(message).toHaveFocus();
});

function getMessages() {
  return page
    .getByRole("list", { name: "Messages" })
    .getByRole("listitem")
    .elements();
}

test("sends the message with the send button and skips empty drafts", async () => {
  await page.getByRole("button", { name: "Send message" }).click();
  expect(getMessages()).toHaveLength(3);
  await userEvent.type(
    page.getByRole("textbox", { name: "Message" }),
    "Sending by 11",
  );
  await page.getByRole("button", { name: "Send message" }).click();
  expect(getMessages()).toHaveLength(4);
  expect(getMessages().at(-1)).toMatchTextContent("Sending by 11");
});
