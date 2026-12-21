import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox");
const listbox = page.getByRole("listbox");

test("popover is positioned correctly", async () => {
  await page.viewport(800, 600);
  const textarea = page.getByRole("combobox", {
    exact: false,
    name: "Comment",
  });
  await textarea.click({ position: { x: 10, y: 10 } });
  await userEvent.keyboard("Hello @a");
  await expect.element(listbox).toBeVisible();
  const textareaBox = textarea.element().getBoundingClientRect();
  const initialPopoverBox = listbox.element().getBoundingClientRect();
  expect(initialPopoverBox.x).toBeGreaterThanOrEqual(textareaBox.x);
  expect(initialPopoverBox.x).toBeLessThan(textareaBox.x + textareaBox.width);
  expect(initialPopoverBox.y).toBeGreaterThan(textareaBox.y);

  await userEvent.keyboard("{Enter}".repeat(10));
  await userEvent.keyboard("{ArrowUp}".repeat(4));
  await userEvent.keyboard("@");
  await expect.element(listbox).toBeVisible();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  const movedPopoverBox = listbox.element().getBoundingClientRect();
  expect(movedPopoverBox.y).not.toBe(initialPopoverBox.y);

  const initialScrollTop = textarea.element().scrollTop;
  await userEvent.pointer({
    coords: { x: textareaBox.x + 10, y: textareaBox.y + 10 },
  });
  await commands.wheel(0, -50);
  await expect
    .poll(() => textarea.element().scrollTop)
    .toBeLessThan(initialScrollTop);
  await expect
    .poll(() => listbox.element().getBoundingClientRect().y)
    .not.toBe(movedPopoverBox.y);
});

test("@ at the beginning", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("@");
  await expect.element(input).toHaveValue("@");
  await expect.element(input).toHaveFocus();
  await expect.element(listbox).toBeVisible();
  await expectActiveDescendant(page.getByRole("option", { name: "diegohaz" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("@diegohaz ");
});

test("# at the beginning", async () => {
  await userEvent.tab();
  await userEvent.keyboard("#");
  await expectActiveDescendant(
    page.getByRole("option", { name: /Critical dependency/ }),
  );
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("#1247 ");
});

test(": at the beginning", async () => {
  await userEvent.tab();
  await userEvent.keyboard(":");
  await expectActiveDescendant(page.getByRole("option", { name: /smile$/ }));
  await userEvent.keyboard("{ArrowUp}");
  await userEvent.keyboard("{ArrowUp}");
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("😌 ");
});

test("typing on the textarea", async () => {
  await userEvent.tab();
  // The list renders in a deferred update. Enter picks the item that it shows,
  // so wait for the active item before each choice.
  await userEvent.keyboard("Hi @");
  await expectActiveDescendant(page.getByRole("option", { name: "diegohaz" }));
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "tcodes0" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Hi @tcodes0 ");
  await userEvent.keyboard("@ma");
  await expectActiveDescendant(
    page.getByRole("option", { name: "matheus1lva" }),
  );
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Hi @tcodes0 @matheus1lva ");
  await userEvent.keyboard("{Backspace}{Enter}{Enter}#lat");
  await expectActiveDescendant(page.getByRole("option", { name: /Latest/ }));
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{Backspace}");
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{Backspace}");
  await expect.element(listbox).toBeVisible();
  await expectActiveDescendant(
    page.getByRole("option", { name: /Critical dependency/ }),
  );
  await userEvent.keyboard("{Enter}");
  await expect
    .element(input)
    .toHaveValue("Hi @tcodes0 @matheus1lva\n\n#1253 t");
});
