import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

// A text query finds the text part inside an error, so find the error from the
// first id in the description of its field.
function getFieldError(field: Locator) {
  const description = field.element().getAttribute("aria-describedby");
  const [errorId] = description?.split(" ") ?? [];
  if (!errorId) throw new Error("Missing field error");
  return page.getByCss(`#${CSS.escape(errorId)}`);
}

// https://github.com/ariakit/ariakit/pull/7491#discussion_r4000613090
test("tabs through composed fields without stopping on their wrappers", async () => {
  for (const [title, name] of [
    ["Field with leading icon", "Filter components"],
    ["Grouped Input", "Handle"],
    ["Share link with copy button", "Share link"],
  ]) {
    const box = page.getByRole("article", { name: title });
    box.getByRole("button", { name: "More info" }).element().focus();
    await userEvent.tab();
    await expect.element(box.getByRole("textbox", { name })).toHaveFocus();
  }
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Copy" }))
    .toHaveFocus();
});

test("names a field from the label around it", async () => {
  const field = page
    .getByRole("article", { name: "Small" })
    .getByRole("textbox", { name: "Postal code" });
  await field.fill("10001");
  await expect.element(field).toHaveValue("10001");
});

test("keeps the key hint out of the search trigger name", async () => {
  const trigger = page
    .getByRole("article", { name: "Search trigger" })
    .getByRole("button", { name: "Search docs" });
  await expect.element(trigger).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8053
test("replaces the error icon and keeps its label out of the description", async () => {
  const box = page.getByRole("article", { name: "Error with another icon" });
  const error = getFieldError(
    box.getByRole("textbox", { name: "Account email" }),
  );
  await expect.element(error).toHaveTextContent("This account is locked.");
  await expect.element(error.getByCss("svg")).toHaveLength(1);
  await expect
    .element(error.getByCss("svg[aria-label='Locked']"))
    .toHaveLength(1);
  await expect
    .element(box.getByRole("textbox", { name: "Account email" }))
    .toHaveAccessibleDescription("This account is locked.");
});

// The page capture shows that the empty panel paints no box.
test("keeps the alert of an empty error panel until its text shows", async () => {
  const box = page.getByRole("article", {
    name: "Error on a panel that shows on blur",
  });
  const field = box.getByRole("textbox", { name: "Username" });
  // The live region is in the accessibility tree before its text.
  const error = box.getByRole("alert");
  await expect.element(error).toBeEmptyDOMElement();
  field.element().focus();
  await userEvent.tab();
  await expect.element(error).toHaveTextContent("Remove the spaces.");
  await expect.element(error.getByCss("svg")).toHaveLength(1);
  await expect.element(field).toHaveAccessibleDescription("Remove the spaces.");
});

// https://github.com/ariakit/ariakit/pull/7491#discussion_r3997757472
test("focuses the share link from the padded field surface", async () => {
  const input = page.getByRole("textbox", { name: "Share link" });
  const field = input.element().parentElement?.parentElement;
  if (!field) throw new Error("Missing field surface");
  const copy = page.getByRole("button", { name: "Copy" });
  expect(field).toBeVisible();
  const box = field.getBoundingClientRect();
  for (const position of [
    { x: box.width / 2, y: 2 },
    { x: box.width / 2, y: box.height - 2 },
    { x: 2, y: box.height / 2 },
  ]) {
    await copy.click();
    await expect.element(copy).toHaveFocus();
    await userEvent.click(field, { position });
    await expect.element(input).toHaveFocus();
  }
  await copy.click();
  await expect.element(copy).toHaveFocus();
  await expect.element(input).not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7491#discussion_r4001176828
test("skips a leading action when focusing the field from group padding", async () => {
  const field = page.getByRole("textbox", { name: "Draft message" });
  const wrapper = field.element().parentElement;
  if (!wrapper) throw new Error("Missing field wrapper");
  await userEvent.click(wrapper, { position: { x: 4, y: 4 } });
  await expect.element(field).toHaveFocus();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect
    .element(page.getByRole("button", { name: "Clear" }))
    .toHaveFocus();
  await expect.element(field).not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7491#discussion_r4001106872
test("does not focus the field when its help popup is clicked", async () => {
  const field = page.getByRole("textbox", { name: "Contact email" });
  await page.getByRole("button", { name: "Email help" }).click();
  const help = page.getByText(
    "Use the email address where you want to receive updates.",
  );
  await expect.element(help).toBeVisible();
  await help.click();
  await expect.element(field).not.toHaveFocus();
  await expect.element(help).toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/7491#discussion_r4000613090
test("focuses the share link from its prefix and preserves the Copy target", async () => {
  await page.getByText("https://").click();
  await expect
    .element(page.getByRole("textbox", { name: "Share link" }))
    .toHaveFocus();
  await page.getByRole("button", { name: "Copy" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copy" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("textbox", { name: "Share link" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7491#discussion_r4000613090
test("does not focus a disabled field from its wrapper", async () => {
  const field = page.getByRole("textbox", { name: "Filter components" });
  field.element().setAttribute("disabled", "");
  const wrapper = field.element().parentElement;
  if (!wrapper) throw new Error("Missing field wrapper");
  await userEvent.click(wrapper, { position: { x: 4, y: 4 } });
  await expect.element(field).not.toHaveFocus();
  await expect.element(wrapper).not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8053
test("marks an error with an icon unless the icon is removed", async () => {
  const marked = getFieldError(
    page
      .getByRole("article", { name: "Error with a long message" })
      .getByRole("textbox", { name: "Email" }),
  );
  await expect
    .element(marked)
    .toMatchTextContent(
      "Another account uses this address. Sign in or use a different address.",
    );
  await expect.element(marked.getByCss("svg")).toHaveLength(1);
  const unmarked = getFieldError(
    page
      .getByRole("article", { name: "Error without an icon" })
      .getByRole("textbox", { name: "Verification code" }),
  );
  await expect.element(unmarked).toMatchTextContent("The code has 6 digits.");
  // No hidden icon part either, so the text starts at the edge, like the hint.
  await expect
    .element(unmarked.getByCss("[aria-hidden]"))
    .not.toBeInTheDocument();
  await expect.element(unmarked.getByCss("svg")).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8053
test("removes the error icon when the error text clears", async () => {
  for (const [title, name, text] of [
    ["Error that clears", "Work email", "@example.com"],
    ["Error that keeps its line", "Phone", "23"],
  ] as const) {
    const field = page
      .getByRole("article", { name: title })
      .getByRole("textbox", { name });
    // The error keeps its element, so the text query would no longer find it
    // once the text clears.
    const error = getFieldError(field);
    const alert = error.element();
    await expect.element(error.getByCss("svg")).toHaveLength(1);
    await userEvent.type(field, text);
    await expect.element(field).not.toHaveAttribute("aria-invalid");
    await expect.element(alert).toBeInTheDocument();
    await expect.element(error.getByCss("svg")).not.toBeInTheDocument();
  }
});

// https://github.com/ariakit/ariakit/issues/8053
test("shows the error icon when an error appears on blur", async () => {
  const box = page.getByRole("article", { name: "Error that shows on blur" });
  const field = box.getByRole("textbox", { name: "Username" });
  const error = box.getByRole("alert");
  await expect.element(error).toBeEmptyDOMElement();
  field.element().focus();
  await userEvent.tab();
  await expect.element(error).toHaveTextContent("Remove the spaces.");
  await expect.element(error.getByCss("svg")).toHaveLength(1);
  await expect.element(field).toHaveAccessibleDescription("Remove the spaces.");
});
