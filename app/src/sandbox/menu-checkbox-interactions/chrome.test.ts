import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("update menu button label on menu item check", async () => {
  const unwatchButton = page.getByRole("button", { name: "Unwatch" });

  await expect.element(unwatchButton).toBeInTheDocument();
  await unwatchButton.click();
  await page.getByRole("menuitemcheckbox", { name: "Issues" }).click();
  await expect
    .element(page.getByRole("button", { name: "Watch" }))
    .toBeInTheDocument();
});

test("check/uncheck menu item on click", async () => {
  const issuesCheckbox = page.getByRole("menuitemcheckbox", { name: "Issues" });
  const releasesCheckbox = page.getByRole("menuitemcheckbox", {
    name: "Releases",
  });

  await page.getByRole("button", { name: "Unwatch" }).click();
  await expect.element(issuesCheckbox).toHaveAttribute("aria-checked", "true");
  await issuesCheckbox.click();
  await expect.element(issuesCheckbox).toHaveAttribute("aria-checked", "false");
  await expect
    .element(releasesCheckbox)
    .toHaveAttribute("aria-checked", "false");
  await releasesCheckbox.click();
  await expect
    .element(releasesCheckbox)
    .toHaveAttribute("aria-checked", "true");
  await releasesCheckbox.click();
  await expect
    .element(releasesCheckbox)
    .toHaveAttribute("aria-checked", "false");
});

test("check/uncheck menu item on enter", async () => {
  const checkbox = page.getByRole("menuitemcheckbox", { name: "Discussions" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(checkbox).toHaveAttribute("aria-checked", "false");
  await userEvent.keyboard("{Enter}");
  await expect.element(checkbox).toHaveAttribute("aria-checked", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(checkbox).toHaveAttribute("aria-checked", "false");
});

test("check/uncheck menu item on space", async () => {
  const checkbox = page.getByRole("menuitemcheckbox", {
    name: "Security alerts",
  });

  await userEvent.tab();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{End}");
  await expect.element(checkbox).toHaveAttribute("aria-checked", "false");
  await userEvent.keyboard(" ");
  await expect.element(checkbox).toHaveAttribute("aria-checked", "true");
  await userEvent.keyboard(" ");
  await expect.element(checkbox).toHaveAttribute("aria-checked", "false");
});

test("typeahead", async () => {
  await page.getByRole("button", { name: "Unwatch" }).click();
  await userEvent.keyboard("d");
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Discussions" }))
    .toHaveFocus();
});

test("keep the group values that an item sets in onChange", async () => {
  await page.getByRole("button", { name: "Channels", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "All channels" }).click();
  for (const name of ["All channels", "Email", "Slack", "Push"]) {
    await expect
      .element(page.getByRole("menuitemcheckbox", { name }))
      .toHaveAttribute("aria-checked", "true");
  }
});

test("uncheck the group when its value is removed and check items again", async () => {
  const button = page.getByRole("button", { name: "Channels", exact: true });
  const email = page.getByRole("menuitemcheckbox", { name: "Email" });
  const slack = page.getByRole("menuitemcheckbox", { name: "Slack" });
  await button.click();
  await email.click();
  await expect.element(email).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Clear channels" }).click();
  await button.click();
  await expect.element(email).toHaveAttribute("aria-checked", "false");
  await email.click();
  await slack.click();
  await expect.element(email).toHaveAttribute("aria-checked", "true");
  await expect.element(slack).toHaveAttribute("aria-checked", "true");
});

test("check and uncheck items of a group with a single value", async () => {
  const list = page.getByRole("menuitemcheckbox", { name: "List" });
  const board = page.getByRole("menuitemcheckbox", { name: "Board" });
  const split = page.getByRole("menuitemcheckbox", { name: "Split" });
  await page.getByRole("button", { name: "View" }).click();
  await expect.element(board).toHaveAttribute("aria-checked", "true");
  await list.click();
  await expect.element(list).toHaveAttribute("aria-checked", "true");
  await expect.element(board).toHaveAttribute("aria-checked", "false");
  await split.click();
  await expect.element(split).toHaveAttribute("aria-checked", "true");
  await expect.element(list).toHaveAttribute("aria-checked", "false");
  await split.click();
  await expect.element(split).toHaveAttribute("aria-checked", "false");
});

test("keep values and a controlled item in sync when onChange renders at once", async () => {
  const item = page.getByRole("menuitemcheckbox", { name: "Status" });
  const columns = page.getByRole("status", { name: "Visible columns" });
  await page.getByRole("button", { name: "Columns" }).click();
  await item.click();
  await expect.element(item).toHaveAttribute("aria-checked", "true");
  await expect.element(columns).toHaveTextContent("Title, Status");
  await item.click();
  await expect.element(item).toHaveAttribute("aria-checked", "false");
  await expect.element(columns).toHaveTextContent("Title");
});

test("check an uncontrolled item when onChange renders at once", async () => {
  const board = page.getByRole("menuitemcheckbox", { name: "Board" });
  await page.getByRole("button", { name: "View" }).click();
  await page.getByRole("menuitemcheckbox", { name: "List" }).click();
  await expect.element(board).toHaveAttribute("aria-checked", "false");
  await board.click();
  await expect
    .element(page.getByRole("status", { name: "Board changes" }))
    .toHaveTextContent("1");
  await expect.element(board).toHaveAttribute("aria-checked", "true");
});
