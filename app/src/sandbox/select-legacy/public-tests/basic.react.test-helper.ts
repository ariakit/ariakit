import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

describe("public-select", () => {
  beforeEach(async () => {
    await page.getByRole("button", { name: "Show public-select" }).click();
  });

  // examples/select/test.ts
  test("opens with the selected item and commits another option", async () => {
    const select = page.getByRole("combobox", {
      name: "Standard favorite fruit",
    });
    await expect.element(select).toMatchTextContent("Apple");
    await select.click();
    await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("aria-selected", "true");
    await page.getByRole("option", { name: "Banana" }).click();
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    await expect.element(select).toMatchTextContent("Banana");
  });
});

describe("public-select-multiple", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-multiple" })
      .click();
  });

  // examples/select-multiple/test.ts
  test("keeps the list open while toggling multiple values", async () => {
    const select = page.getByRole("combobox", {
      name: "Multiple favorite food",
    });
    await expect.element(select).toMatchTextContent("2 food selected");
    await select.click();
    await page.getByRole("option", { name: "Chocolate" }).click();
    await expect
      .element(page.getByRole("option", { name: "Chocolate" }))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByRole("listbox")).toBeVisible();
    await expect.element(select).toMatchTextContent("3 food selected");
  });
});

describe("public-select-form", () => {
  beforeEach(async () => {
    await page.getByRole("button", { name: "Show public-select-form" }).click();
  });

  // examples/select-form/test.ts
  test("submits the legacy Select value through its native control", async () => {
    using alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    await page
      .getByRole("button", { name: "Submit legacy select form" })
      .click();
    expect(alert).toHaveBeenCalledWith("Apple");
    await page.getByRole("combobox", { name: "Form favorite fruit" }).click();
    await page.getByRole("option", { name: "Orange" }).click();
    await page
      .getByRole("button", { name: "Submit legacy select form" })
      .click();
    expect(alert).toHaveBeenLastCalledWith("Orange");
  });
});

describe("public-select-autofill", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-autofill" })
      .click();
  });

  const nativeSelect = page.getByCss('select[name="legacy-public-role"]');

  // examples/select-autofill/test.ts
  test("mirrors native autofill and redirects native focus", async () => {
    const select = page.getByRole("combobox", { name: "Legacy role" });
    await nativeSelect.selectOptions("Tutor");
    await expect.element(select).toHaveAttribute("data-autofill");
    await expect.element(select).toMatchTextContent("Tutor");
    nativeSelect.element().focus();
    await expect.element(select).toHaveFocus();
  });
});

describe("public-select-form-disabled", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-form-disabled" })
      .click();
  });

  // examples/select-form-disabled/test.ts
  test("is disabled and omits its value from form submission", async () => {
    using alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const select = page.getByRole("combobox", {
      name: "Disabled favorite fruit",
    });
    await expect.element(select).toBeDisabled();
    await expect.element(select).toHaveAttribute("aria-disabled", "true");
    await select.click({ force: true });
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    await page
      .getByRole("button", { name: "Submit disabled legacy select" })
      .click();
    expect(alert).toHaveBeenCalledWith(null);
  });
});

describe("public-select-items-unmount", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-items-unmount" })
      .click();
  });

  // examples/select-items-unmount/test.ts
  test("restores registered items after the popover unmounts", async () => {
    const select = page.getByRole("combobox", {
      name: "Unmounting favorite fruit",
    });
    await select.click();
    await page.getByRole("option", { name: "Banana" }).click();
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    await select.click();
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toHaveAttribute("aria-selected", "true");
  });
});

describe("public-select-default-open-controlled", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", {
        name: "Show public-select-default-open-controlled",
      })
      .click();
  });

  // examples/select-default-open-controlled/test.ts
  test("lets the controlled popover toggle from its initial open state", async () => {
    const select = page.getByRole("combobox", {
      name: "Default-open favorite fruit",
    });
    await expect.element(page.getByRole("listbox")).toBeVisible();
    await select.click();
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    await select.click();
    await expect.element(page.getByRole("listbox")).toBeVisible();
  });
});

describe("public-select-valueless-items", () => {
  beforeEach(async () => {
    await page
      .getByRole("button", { name: "Show public-select-valueless-items" })
      .click();
  });

  // https://github.com/ariakit/ariakit/issues/6319
  test("arrow key on the closed legacy Select does not freeze the page when all following items have no value", async () => {
    const select = page.getByRole("combobox", {
      name: "Valueless favorite fruit",
    });
    await select.click();
    await expect
      .element(page.getByRole("option", { name: "Cherry" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("option", { name: "Cherry" }))
      .not.toBeInTheDocument();
    await expect.element(select).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("option", { name: "Cherry" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("option", { name: "Cherry" }))
      .toHaveAttribute("data-active-item");
  });

  // https://github.com/ariakit/ariakit/issues/6319
  test("arrow keys on the closed legacy Select skip the trailing item without value", async () => {
    const select = page.getByRole("combobox", {
      name: "Valueless favorite color",
    });
    await select.click();
    await expect
      .element(page.getByRole("option", { name: "Green" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("option", { name: "Green" }))
      .not.toBeInTheDocument();
    await expect.element(select).toHaveFocus();
    await expect.element(select).toMatchTextContent("Green");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(select).toMatchTextContent("Blue");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(select).toMatchTextContent("Blue");
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(select).toMatchTextContent("Green");
  });

  // https://github.com/ariakit/ariakit/issues/6319
  test("arrow keys on the closed legacy Select with focusLoop wrap past the item without value", async () => {
    const select = page.getByRole("combobox", {
      name: "Valueless favorite shape",
    });
    await select.click();
    await expect
      .element(page.getByRole("option", { name: "Triangle" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("option", { name: "Triangle" }))
      .not.toBeInTheDocument();
    await expect.element(select).toHaveFocus();
    await expect.element(select).toMatchTextContent("Triangle");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(select).toMatchTextContent("Square");
  });
});
