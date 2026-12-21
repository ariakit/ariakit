import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

function spyOnLog() {
  return vi.spyOn(console, "log").mockImplementation(() => {});
}

let log = spyOnLog();

beforeEach(() => {
  log = spyOnLog();
  return () => log.mockClear();
});

function getVisualState() {
  const checkboxes = page
    .getByRole("menuitemcheckbox", { includeHidden: true })
    .elements();
  const radios = page
    .getByRole("menuitemradio", { includeHidden: true })
    .elements();
  return [...checkboxes, ...radios].reduce<Record<string, string | string[]>>(
    (acc, element) => {
      // Non-native checkboxes and radios expose these properties on their
      // elements, just like their native equivalents.
      if (!("name" in element) || typeof element.name !== "string") return acc;
      if (!("value" in element) || typeof element.value !== "string")
        return acc;
      if (!("checked" in element)) return acc;
      if (element.getAttribute("role") === "menuitemradio") {
        acc[element.name] = element.checked
          ? element.value
          : acc[element.name] || "";
        return acc;
      }
      const accValue = acc[element.name];
      const withoutValue = Array.isArray(accValue)
        ? accValue.filter((v) => v !== element.value)
        : [];
      acc[element.name] = element.checked
        ? [...withoutValue, element.value]
        : withoutValue;
      return acc;
    },
    {},
  );
}

test("default values", async () => {
  expect(getVisualState()).toEqual({
    checkboxControlled: ["Banana"],
    checkboxParent: ["Orange"],
    checkboxUncontrolled: ["Banana", "Grape"],
    radioControlled: "Banana",
    radioParent: "Orange",
    radioUncontrolled: "Banana",
  });
  expect(log.mock.lastCall?.at(0)).toEqual({
    checkboxControlled: ["Banana"],
    checkboxParent: ["Orange"],
    checkboxUncontrolled: ["Banana", "Grape"],
    radioControlled: "Banana",
    radioParent: "Orange",
    radioUncontrolled: "Banana",
  });
});

test("interact with checkboxControlled items", async () => {
  await page.getByRole("button", { name: "Menu" }).click();
  await page
    .getByRole("menuitemcheckbox", { name: "Apple (checkboxControlled)" })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "Banana (checkboxControlled)" })
    .click();
  await page
    .getByRole("menuitemcheckbox", {
      name: "Grape (checkboxControlled)",
      includeHidden: true,
    })
    .click({ force: true });
  await page
    .getByRole("menuitemcheckbox", { name: "Orange (checkboxControlled)" })
    .click();
  expect(getVisualState().checkboxControlled).toEqual(["Orange"]);
  expect(log.mock.lastCall?.at(0).checkboxControlled).toEqual(["Orange"]);
  log.mockClear();
  await page
    .getByRole("menuitemcheckbox", { name: "Orange (checkboxControlled)" })
    .click();
  expect(getVisualState().checkboxControlled).toEqual([]);
  expect(log.mock.lastCall?.at(0).checkboxControlled).toEqual([]);
});

test("interact with checkboxUncontrolled items", async () => {
  await page.getByRole("button", { name: "Menu" }).click();
  await page
    .getByRole("menuitemcheckbox", { name: "Apple (checkboxUncontrolled)" })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "Banana (checkboxUncontrolled)" })
    .click();
  await page
    .getByRole("menuitemcheckbox", {
      name: "Grape (checkboxUncontrolled)",
      includeHidden: true,
    })
    .click({ force: true });
  await page
    .getByRole("menuitemcheckbox", { name: "Orange (checkboxUncontrolled)" })
    .click();
  expect(getVisualState().checkboxUncontrolled).toEqual([
    "Apple",
    "Grape",
    "Orange",
  ]);
  expect(log.mock.lastCall?.at(0).checkboxUncontrolled).toEqual([
    "Grape",
    "Apple",
    "Orange",
  ]);
  log.mockClear();
  await page
    .getByRole("menuitemcheckbox", { name: "Orange (checkboxUncontrolled)" })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "Apple (checkboxUncontrolled)" })
    .click();
  expect(getVisualState().checkboxUncontrolled).toEqual(["Grape"]);
  expect(log.mock.lastCall?.at(0).checkboxUncontrolled).toEqual(["Grape"]);
});

test("interact with checkboxParent items", async () => {
  await page.getByRole("button", { name: "Menu" }).click();
  await page
    .getByRole("menuitemcheckbox", { name: "Apple (checkboxParent)" })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "Banana (checkboxParent)" })
    .click();
  await page
    .getByRole("menuitemcheckbox", {
      name: "Grape (checkboxParent)",
      includeHidden: true,
    })
    .click({ force: true });
  await page
    .getByRole("menuitemcheckbox", { name: "Orange (checkboxParent)" })
    .click();
  expect(getVisualState().checkboxParent).toEqual(["Banana"]);
  expect(log.mock.lastCall?.at(0).checkboxParent).toEqual(["Banana"]);
  log.mockClear();
  await page
    .getByRole("menuitemcheckbox", { name: "Banana (checkboxParent)" })
    .click();
  expect(getVisualState().checkboxParent).toEqual([]);
  expect(log.mock.lastCall?.at(0).checkboxParent).toEqual([]);
});

test("interact with radioControlled items", async () => {
  await page.getByRole("button", { name: "Menu" }).click();
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Apple (radioControlled)" })
    .click();
  expect(getVisualState().radioControlled).toBe("Banana");
  expect(log.mock.calls).toHaveLength(0);
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Banana (radioControlled)" })
    .click();
  expect(getVisualState().radioControlled).toBe("Banana");
  expect(log.mock.calls).toHaveLength(0);
  log.mockClear();
  await page
    .getByRole("menuitemradio", {
      name: "Grape (radioControlled)",
      includeHidden: true,
    })
    .click({ force: true });
  expect(getVisualState().radioControlled).toBe("Banana");
  expect(log.mock.calls).toHaveLength(0);
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Orange (radioControlled)" })
    .click();
  expect(getVisualState().radioControlled).toBe("Orange");
  expect(log.mock.lastCall?.at(0).radioControlled).toBe("Orange");
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Banana (radioControlled)" })
    .click();
  expect(getVisualState().radioControlled).toBe("Banana");
  expect(log.mock.lastCall?.at(0).radioControlled).toBe("Banana");
});

test("interact with radioUncontrolled items", async () => {
  await page.getByRole("button", { name: "Menu" }).click();
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Apple (radioUncontrolled)" })
    .click();
  expect(getVisualState().radioUncontrolled).toBe("Apple");
  expect(log.mock.lastCall?.at(0).radioUncontrolled).toBe("Apple");
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Banana (radioUncontrolled)" })
    .click();
  expect(getVisualState().radioUncontrolled).toBe("Banana");
  expect(log.mock.lastCall?.at(0).radioUncontrolled).toBe("Banana");
  log.mockClear();
  await page
    .getByRole("menuitemradio", {
      name: "Grape (radioUncontrolled)",
      includeHidden: true,
    })
    .click({ force: true });
  expect(getVisualState().radioUncontrolled).toBe("Banana");
  expect(log.mock.calls).toHaveLength(0);
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Orange (radioUncontrolled)" })
    .click();
  expect(getVisualState().radioUncontrolled).toBe("Orange");
  expect(log.mock.lastCall?.at(0).radioUncontrolled).toBe("Orange");
});

test("interact with radioParent items", async () => {
  await page.getByRole("button", { name: "Menu" }).click();
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Apple (radioParent)" })
    .click();
  expect(getVisualState().radioParent).toBe("Orange");
  expect(log.mock.calls).toHaveLength(0);
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Orange (radioParent)" })
    .click();
  expect(getVisualState().radioParent).toBe("Orange");
  expect(log.mock.calls).toHaveLength(0);
  log.mockClear();
  await page
    .getByRole("menuitemradio", {
      name: "Grape (radioParent)",
      includeHidden: true,
    })
    .click({ force: true });
  expect(getVisualState().radioParent).toBe("Orange");
  expect(log.mock.calls).toHaveLength(0);
  log.mockClear();
  await page
    .getByRole("menuitemradio", { name: "Banana (radioParent)" })
    .click();
  expect(getVisualState().radioParent).toBe("Banana");
  expect(log.mock.lastCall?.at(0).radioParent).toBe("Banana");
});

test("navigate with keyboard ignoring disabled items", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(
      page.getByRole("menuitemcheckbox", {
        name: "Apple (checkboxControlled)",
      }),
    )
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(
      page.getByRole("menuitemcheckbox", {
        name: "Banana (checkboxControlled)",
      }),
    )
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(
      page.getByRole("menuitemcheckbox", {
        name: "Orange (checkboxControlled)",
      }),
    )
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(
      page.getByRole("menuitemcheckbox", {
        name: "Apple (checkboxUncontrolled)",
      }),
    )
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(
      page.getByRole("menuitemcheckbox", {
        name: "Banana (checkboxUncontrolled)",
      }),
    )
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(
      page.getByRole("menuitemcheckbox", {
        name: "Orange (checkboxUncontrolled)",
      }),
    )
    .toHaveFocus();
  await userEvent.keyboard("bbbb");
  await expect
    .element(
      page.getByRole("menuitemradio", { name: "Banana (radioControlled)" }),
    )
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(
      page.getByRole("menuitemradio", { name: "Orange (radioControlled)" }),
    )
    .toHaveFocus();
});

test("reset radioControlled externally", async () => {
  const menuButton = page.getByRole("button", { name: "Menu" });

  await menuButton.click();
  const orange = page.getByRole("menuitemradio", {
    name: "Orange (radioControlled)",
  });
  await expect.element(orange).toHaveAttribute("aria-checked", "false");
  expect(orange.element().querySelector("svg")).toBeNull();
  await orange.click();
  await expect.element(orange).toHaveAttribute("aria-checked", "true");
  expect(orange.element().querySelector("svg")).not.toBeNull();
  await page.getByRole("button", { name: "Reset radioControlled" }).click();
  expect(
    document.querySelector("[data-radio-controlled-value]")?.textContent,
  ).toBe("");
  await menuButton.click();
  const resetOrange = page.getByRole("menuitemradio", {
    name: "Orange (radioControlled)",
  });
  await expect.element(resetOrange).toHaveAttribute("aria-checked", "false");
  expect(resetOrange.element().querySelector("svg")).toBeNull();
});
