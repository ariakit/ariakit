import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "Find records" });

test("auto select with inline autocomplete on typing", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await expect.element(input).toHaveValue("annual_report.pdf");
  await expect.element(input).toHaveSelection("nnual_report.pdf");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("images_backup.tar.gz");
  await expect.element(input).toHaveSelection("");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(input).toHaveValue("annual_report.pdf");
  await expect.element(input).toHaveSelection("nnual_report.pdf");
  await userEvent.keyboard("e");
  await expect.element(input).toHaveValue("ae");
  await expect.element(input).toHaveSelection("");
  await userEvent.keyboard("{Backspace}{Backspace}j");
  await expect.element(input).toHaveValue("john Smith");
  await expect.element(input).toHaveSelection("ohn Smith");
  await userEvent.keyboard("{Backspace}o");
  await expect.element(input).toHaveValue("john Smith");
  await expect.element(input).toHaveSelection("hn Smith");
});

test("auto select with inline autocomplete on arrow down", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("John Smith");
  await expect.element(input).toHaveSelection("John Smith");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Emma Johnson");
  await expect.element(input).toHaveSelection("");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(input).toHaveValue("John Smith");
});

test("auto select with inline autocomplete on typing + clearing", async () => {
  await userEvent.tab();
  await userEvent.keyboard("em");
  await expect.element(input).toHaveValue("emma Johnson");
  await expect.element(input).toHaveSelection("ma Johnson");
  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveValue("em");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Emma Johnson" }),
  );
  await expect.element(input).toHaveSelection("");
  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveValue("e");
  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveValue("");
  await userEvent.keyboard("j");
  await expect.element(input).toHaveValue("john Smith");
  await expectActiveDescendant(
    page.getByRole("option", { name: "John Smith" }),
  );
  await expect.element(input).toHaveSelection("ohn Smith");
  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveValue("j");
});

test("text selection with shift+arrow keys and replacement", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Emma Johnson");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Emma Johnson" }),
  );
  await expect.element(input).toHaveSelection("");

  for (const _ of "Emma Johnson") {
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
  }
  await expect.element(input).toHaveSelection("Emma Johnson");

  await userEvent.keyboard("m");
  await expect.element(input).toHaveValue("michael Brown");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Michael Brown" }),
  );
  await expect.element(input).toHaveSelection("ichael Brown");
});

test("blur input after autocomplete", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await expect.element(input).toHaveValue("annual_report.pdf");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("images_backup.tar.gz");
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(input).toHaveValue("images_backup.tar.gz");
});

test("autocomplete on focus on hover", async () => {
  await input.click();
  await userEvent.keyboard("m");
  await expect.element(input).toHaveValue("michael Brown");
  await page.getByRole("option", { name: "Sarah Davis" }).hover();
  await expect.element(input).toHaveValue("m");
});

test("composition text", async () => {
  // A dead key starts a composition. The browser replaces the pending accent
  // with the composed letter before it sends compositionend.
  await input.click();
  const element = input.element();
  element.dispatchEvent(
    new CompositionEvent("compositionstart", { bubbles: true }),
  );
  await input.fill("'");
  await expect
    .element(page.getByRole("option", { name: "John Smith" }))
    .not.toBeInTheDocument();
  await input.fill("á");
  element.dispatchEvent(
    new CompositionEvent("compositionend", { bubbles: true, data: "á" }),
  );
  await expect.element(input).toHaveValue("ánnual_report.pdf");
  await expect.element(input).toHaveSelection("nnual_report.pdf");
  await expectActiveDescendant(
    page.getByRole("option", { name: "annual_report.pdf" }),
  );
});
