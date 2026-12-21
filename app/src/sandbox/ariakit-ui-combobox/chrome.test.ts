import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";

// A text query finds the text part inside an error, so find the error from the
// first id in the description of its field.
function getFieldError(field: Locator) {
  const description = field.element().getAttribute("aria-describedby");
  const [errorId] = description?.split(" ") ?? [];
  return page.getByCss(`[id="${errorId}"]`);
}

test("keeps the arrow apart from the icon in a select with an empty label", () => {
  const select = page.getByRole("combobox", { name: "Blank arrow first" });
  const parts = select.getByCss("svg");
  const arrow = parts.nth(0).element().getBoundingClientRect();
  const icon = parts.nth(1).element().getBoundingClientRect();
  expect(icon.left).toBeGreaterThan(arrow.right);
});

test("keeps the arrow at the end of a stretched select with an empty label", () => {
  const select = page.getByRole("combobox", { name: "Blank prompt" });
  const icon = select.getByCss("svg").element().getBoundingClientRect();
  const box = select.element().getBoundingClientRect();
  expect(box.right - icon.right).toBeLessThan(icon.left - box.left);
});

// https://github.com/ariakit/ariakit/issues/7473
test("replaces the select placeholder when a region is selected", async () => {
  const select = page.getByRole("combobox", { name: "Shipping region" });
  await expect.element(select).toHaveTextContent("Choose a region");
  await select.click();
  await page
    .getByRole("listbox", { name: "Shipping region" })
    .getByRole("option", { name: "Europe" })
    .click();
  await expect.element(select).toHaveTextContent("Europe");
});

// https://github.com/ariakit/ariakit/issues/7473
test("restores a rich placeholder after clearing a multiple selection", async () => {
  const select = page.getByRole("combobox", { name: "Extra regions" });
  await expect.element(select).toHaveTextContent("No regions selected");
  await expect.element(select.getByCss("em")).toBeVisible();
  await select.click();
  const list = page.getByRole("listbox", { name: "Extra regions" });
  await list.getByRole("option", { name: "Europe" }).click();
  await list.getByRole("option", { name: "Asia" }).click();
  await expect.element(select).toHaveTextContent("Europe, Asia");
  await list.getByRole("option", { name: "Europe" }).click();
  await list.getByRole("option", { name: "Asia" }).click();
  await expect.element(select).toHaveTextContent("No regions selected");
});

// https://github.com/ariakit/ariakit/issues/7473
test("preserves default selection and explicit display content with a placeholder", async () => {
  await expect
    .element(page.getByRole("combobox", { name: "Automatic region" }))
    .toHaveTextContent("Europe");
  await expect
    .element(page.getByRole("combobox", { name: "Custom prompt" }))
    .toHaveTextContent("0");
  await expect
    .element(page.getByRole("combobox", { name: "Blank prompt" }))
    .toHaveTextContent("");
  await expect
    .element(page.getByRole("combobox", { name: "Zero prompt" }))
    .toHaveTextContent("0");
});

// https://github.com/ariakit/ariakit/issues/7473
test("keeps searchable select roles and keyboard selection with the UI list", async () => {
  const dialog = page.getByRole("dialog", { name: "Timezone" });
  const input = dialog.getByRole("combobox", { name: "Search timezones" });
  const list = dialog.getByRole("listbox", { name: "Timezone" });
  await expect.element(input).toBeVisible();
  await expect.element(list).toBeVisible();
  await userEvent.type(input, "Tokyo");
  await expect.element(list.getByRole("option")).toHaveLength(1);
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("combobox", { name: "Timezone" }))
    .toHaveTextContent("Asia/Tokyo");
});

// The lists held open in this sandbox mark every list that already exists when
// they open as outside them, and Ariakit then ignores Escape on it. The lists
// that tests open render in a portal and mount on open to avoid the marks, and
// these tests guard that they still close on Escape.
// https://github.com/ariakit/ariakit/issues/7463
test("closes the live combobox list on Escape", async () => {
  const input = page.getByRole("combobox", { name: "Destination" });
  await input.click();
  const list = page.getByRole("listbox", { name: "Destination" });
  await expect.element(list).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(list).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7463
test("closes the live select lists on Escape", async () => {
  for (const name of ["Favorite fruit", "Review status"]) {
    const select = page.getByRole("combobox", { name });
    await select.click();
    const list = page.getByRole("listbox", { name });
    await expect.element(list).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(list).not.toBeInTheDocument();
    await expect.element(select).toHaveFocus();
  }
});

test("filters, completes inline and closes on Enter", async () => {
  const input = page.getByRole("combobox", { name: "Destination" });
  await input.click();
  const list = page.getByRole("listbox", { name: "Destination" });
  await expect.element(list).toBeVisible();
  // The popover renders in a portal, outside the box.
  await expect
    .element(
      page
        .getByRole("article", { name: "Default" })
        .getByRole("listbox", { name: "Destination" }),
    )
    .toHaveLength(0);
  await userEvent.keyboard("Den");
  await expect.element(input).toHaveValue("Denmark");
  await expect.element(list.getByRole("option")).toHaveLength(1);
  await userEvent.keyboard("{Enter}");
  await expect.element(list).not.toBeInTheDocument();
  await expect.element(input).toHaveValue("Denmark");
});

// https://github.com/ariakit/ariakit/issues/7473
test("updates a persistent empty-result status outside the options", async () => {
  const input = page.getByRole("combobox", { name: "Destination" });
  const status = page.getByRole("status");
  const region = status.element();
  await expect.element(status).toBeEmptyDOMElement();
  await input.click();
  await userEvent.keyboard("xyz");
  const list = page.getByRole("listbox", { name: "Destination" });
  await expect.element(list.getByRole("option")).toHaveLength(0);
  await expect
    .element(
      page
        .getByRole("dialog", { name: "Destination" })
        .getByText("No results found"),
    )
    .toBeVisible();
  await expect.element(list).not.toMatchTextContent("No results found");
  await expect.element(status).toHaveTextContent("No results found");
  await expect.element(status).toHaveAttribute("aria-live", "polite");
  await expect.element(status).toHaveAttribute("aria-atomic", "true");
  await expect
    .element(
      page.getByRole("dialog", { name: "Destination" }).getByRole("status"),
    )
    .toHaveLength(0);
  await userEvent.keyboard("{Backspace}{Backspace}{Backspace}");
  await expect
    .element(list.getByRole("option", { name: "Argentina" }))
    .toBeVisible();
  await expect.element(status).toBeEmptyDOMElement();
  await userEvent.keyboard("{Escape}");
  await expect.element(status).toHaveLength(1);
  expect(status.element()).toBe(region);
});

test("renders the select list in a portal", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });
  await select.click();
  await expect
    .element(page.getByRole("listbox", { name: "Favorite fruit" }))
    .toBeVisible();
  await expect
    .element(
      page
        .getByRole("article", { name: "Default select" })
        .getByRole("listbox", { name: "Favorite fruit" }),
    )
    .toHaveLength(0);
  await page.getByRole("option", { name: "Cherry" }).click();
  await expect.element(select).toHaveTextContent("Cherry");
  await expect
    .element(page.getByRole("listbox", { name: "Favorite fruit" }))
    .not.toBeInTheDocument();
});

test("lets a long select list scroll inside its height cap", async () => {
  const list = page
    .getByRole("article", { name: "Long list" })
    .getByRole("listbox", { name: "Start time" });
  await list.hover();
  await commands.wheel(0, 400);
  await expect.poll(() => list.element().scrollTop).toBeGreaterThan(0);
});

test("joins the values of a multiple selection", async () => {
  const article = page.getByRole("article", { name: "Multiple selection" });
  await expect
    .element(article.getByRole("combobox", { name: "Toppings" }))
    .toHaveTextContent("Cheese, Olives");
  await expect
    .element(article.getByRole("option", { name: "Cheese" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(article.getByRole("option", { name: "Olives" }))
    .toHaveAttribute("aria-selected", "true");
});

// Regression fixtures.
// https://github.com/ariakit/ariakit/pull/5240#discussion_r3973490977
test("displays zero counts instead of the selected value", async () => {
  await expect
    .element(page.getByRole("combobox", { name: "Unread messages" }))
    .toHaveTextContent("0");
  await expect
    .element(page.getByRole("combobox", { name: "Open issues" }))
    .toHaveTextContent("0");
  await page.getByRole("combobox", { name: "Open issues" }).click();
  await expect.element(page.getByRole("option", { name: "0" })).toBeVisible();
  await page.getByRole("option", { name: "0" }).click();
  // The combobox-item-highlight list stays open in this sandbox, so the query
  // names the list that closes.
  await expect
    .element(page.getByRole("listbox", { name: "Open issues" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3973273374
test("opens and selects with a supplied store", async () => {
  const select = page.getByRole("combobox", { name: "Fruit" });
  await expect.element(select).toHaveTextContent("Apple");
  await select.click();
  await expect
    .element(page.getByRole("option", { name: "Orange" }))
    .toBeVisible();
  await page.getByRole("option", { name: "Orange" }).click();
  await expect.element(select).toHaveTextContent("Orange");
  await expect.element(page.getByText("Selected fruit: Orange")).toBeVisible();
  // The combobox-item-highlight list stays open in this sandbox, so the query
  // names the list that closes.
  await expect
    .element(page.getByRole("listbox", { name: "Fruit" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3974549543
test("falls back from false labels and keeps conditional options named", async () => {
  const button = page.getByRole("combobox", { name: "Status filter" });
  await expect.element(button).toHaveTextContent("Open");
  await expect
    .element(page.getByRole("combobox", { name: "Status summary" }))
    .toHaveTextContent("0Summary");
  await button.click();
  await page.getByRole("option", { name: "Closed" }).click();
  await expect.element(button).toHaveTextContent("Closed");
  await setChecked(
    page.getByRole("checkbox", { name: "Show status labels" }),
    true,
  );
  await expect.element(button).toMatchTextContent("Custom status");
  await button.click();
  await expect
    .element(page.getByRole("option", { name: "Closed status" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3974549543
test("omits false icon slots and preserves zero icons", async () => {
  const button = page.getByRole("combobox", { name: "Status filter" });
  await expect.element(button.getByCss(":scope > *")).toHaveLength(1);
  await button.click();
  // Other lists are open in this sandbox, so the options come from this one.
  const options = page
    .getByRole("listbox", { name: "Status filter" })
    .getByRole("option");
  await expect.element(options.nth(0).getByCss(":scope > *")).toHaveLength(1);
  await expect.element(options.nth(1).getByCss(":scope > *")).toHaveLength(1);
  await expect
    .element(page.getByRole("option", { name: /^0\s*No activity$/ }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3974549543
test("preserves intentional empty strings", async () => {
  await expect
    .element(page.getByRole("combobox", { name: "Blank display" }))
    .toHaveTextContent("");
  await expect
    .element(page.getByRole("combobox", { name: "Blank summary" }))
    .toHaveTextContent("");
  await page.getByRole("combobox", { name: "Status filter" }).click();
  await expect
    .element(page.getByRole("option", { name: "Blank status" }))
    .toHaveTextContent("");
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3972224343
test("keeps an editable input when an optional render is undefined", async () => {
  await page.getByRole("textbox", { name: "Project name" }).fill("Website");
  await expect.element(page.getByText("Project: Website")).toBeVisible();
  await page
    .getByRole("textbox", { name: "Notes" })
    .fill("First line\nSecond line");
  await expect
    .element(page.getByRole("textbox", { name: "Notes" }))
    .toHaveValue("First line\nSecond line");
});

// https://github.com/ariakit/ariakit/pull/5240#discussion_r3972224343
test("keeps the combobox list in a portal with optional position props", async () => {
  await page.getByRole("combobox", { name: "Assignee" }).click();
  await expect
    .element(page.getByRole("listbox", { name: "Assignee" }))
    .toBeVisible();
  await expect
    .element(
      page.getByRole("region", { name: "Project editor" }).getByRole("listbox"),
    )
    .toHaveLength(0);
});

// https://github.com/ariakit/ariakit/issues/8053
test("replaces the select error icon and keeps its label out of the description", async () => {
  const box = page.getByRole("article", {
    name: "Select error with another icon",
  });
  const error = getFieldError(
    box.getByRole("combobox", { name: "Billing plan" }),
  );
  await expect
    .element(error)
    .toHaveTextContent("Only an owner can change the plan.");
  await expect.element(error.getByCss("svg")).toHaveLength(1);
  await expect
    .element(error.getByCss("svg[aria-label='Locked']"))
    .toHaveLength(1);
  await expect
    .element(box.getByRole("combobox", { name: "Billing plan" }))
    .toHaveAccessibleDescription("Only an owner can change the plan.");
});

test("keeps a decorative default check when the custom icon is false", async () => {
  await page.getByRole("combobox", { name: "Notifications" }).click();
  const email = page.getByRole("option", { name: "Email" });
  const sms = page.getByRole("option", { name: "SMS" });
  expect(email.element().firstElementChild).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(sms.element().firstElementChild).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(sms.element().querySelector("svg")).not.toBeInTheDocument();
  await sms.click();
  await expect.element(sms).toHaveAttribute("aria-selected", "true");
  expect(sms.element().querySelector("svg")).toBeInTheDocument();
  await email.click();
  await expect.element(email).toHaveAttribute("aria-selected", "false");
  expect(email.element().querySelector("svg")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Notifications" }))
    .toHaveTextContent("SMS");
});

// https://github.com/ariakit/ariakit/issues/8053
test("marks the select error with an icon that the description leaves out", async () => {
  const box = page.getByRole("article", { name: "Select fields" });
  const error = getFieldError(
    box.getByRole("combobox", { name: "Delivery country" }),
  );
  await expect.element(error).toMatchTextContent("Choose a country.");
  await expect.element(error.getByCss("svg")).toHaveLength(1);
  await expect
    .element(box.getByRole("combobox", { name: "Delivery country" }))
    .toHaveAccessibleDescription("Choose a country.");
});

// https://github.com/ariakit/ariakit/issues/8053
test("removes the select error icon with icon false", async () => {
  const box = page.getByRole("article", {
    name: "Select error without an icon",
  });
  const error = getFieldError(
    box.getByRole("combobox", { name: "Report frequency" }),
  );
  await expect
    .element(error)
    .toMatchTextContent("Weekly reports need a team plan.");
  // No hidden icon part either, so the text starts at the edge, like the hint.
  await expect.element(error.getByCss("[aria-hidden]")).not.toBeInTheDocument();
  await expect.element(error.getByCss("svg")).not.toBeInTheDocument();
  await expect
    .element(box.getByRole("combobox", { name: "Report frequency" }))
    .toHaveAccessibleDescription(
      "Weekly reports need a team plan. Reports go to every admin.",
    );
});

// https://github.com/ariakit/ariakit/issues/8053
test("removes the select error icon when the error text clears", async () => {
  const select = page
    .getByRole("article", { name: "Select error that clears" })
    .getByRole("combobox", { name: "Billing country" });
  // The error keeps its element, so the text query would no longer find it once
  // the text clears.
  const error = getFieldError(select);
  const message = error.element();
  await expect.element(error.getByCss("svg")).toHaveLength(1);
  await select.click();
  await page
    .getByRole("listbox", { name: "Billing country" })
    .getByRole("option", { name: "Spain" })
    .click();
  await expect.element(select).not.toHaveAttribute("aria-invalid");
  await expect.element(message).toBeInTheDocument();
  await expect.element(error.getByCss("svg")).not.toBeInTheDocument();
});
