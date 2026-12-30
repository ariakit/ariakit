import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

interface FixtureLabels {
  country: string;
  fruit: string;
  loadFruitOptions: string;
  loadRenderedFruitOptions: string;
  renderedFruit: string;
}

const fixtures: Record<"Combobox" | "Select", FixtureLabels> = {
  Combobox: {
    country: "Country",
    fruit: "Fruit",
    loadFruitOptions: "Load fruit options",
    loadRenderedFruitOptions: "Load rendered fruit options",
    renderedFruit: "Rendered fruit",
  },
  Select: {
    country: "Legacy Select country",
    fruit: "Legacy Select fruit",
    loadFruitOptions: "Load legacy select fruit options",
    loadRenderedFruitOptions: "Load legacy select rendered fruit options",
    renderedFruit: "Legacy Select rendered fruit",
  },
};

for (const [name, labels] of Object.entries(fixtures)) {
  describe(name, () => {
    for (const open of ["Enter", "click"]) {
      // https://github.com/ariakit/ariakit/issues/2699
      test(
        open === "Enter"
          ? "matches custom item content and skips empty text while open"
          : "matches custom item content and skips empty text after a click",
        async () => {
          const select = page.getByRole("combobox", { name: labels.country });
          if (open === "click") {
            await select.click();
          } else {
            select.element().focus();
            await userEvent.keyboard("{Enter}");
          }
          await expect
            .element(page.getByRole("option", { name: "Brazil" }))
            .toHaveAttribute("data-active-item");

          await userEvent.keyboard("c");

          await expect
            .element(page.getByRole("option", { name: "Citrus" }))
            .not.toHaveAttribute("data-active-item");
          await expect
            .element(page.getByRole("option", { name: "Canada" }))
            .toHaveAttribute("data-active-item");
        },
      );
    }

    // https://github.com/ariakit/ariakit/issues/2699
    test("matches custom item content while closed", async () => {
      const select = page.getByRole("combobox", { name: labels.country });
      select.element().focus();
      await userEvent.keyboard("c");

      await expect.element(select).toMatchTextContent("Canada");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    });

    // https://github.com/ariakit/ariakit/issues/2699
    test("updates custom item text", async () => {
      await page.getByRole("button", { name: "Use country aliases" }).click();
      await page.getByRole("combobox", { name: labels.country }).click();

      await userEvent.keyboard("d");

      await expect
        .element(page.getByRole("option", { name: "Canada" }))
        .toHaveAttribute("data-active-item");
    });

    // https://github.com/ariakit/ariakit/issues/6733
    test("typeahead updates the value for late unmounted items", async () => {
      await page.getByRole("button", { name: labels.loadFruitOptions }).click();

      const select = page.getByRole("combobox", { name: labels.fruit });
      await expect.element(select).toHaveFocus();
      await expect
        .element(page.getByRole("option", { name: "Apple" }))
        .not.toBeInTheDocument();
      await expect
        .element(
          page.getByRole("status", { name: `${labels.fruit} active item` }),
        )
        .toMatchTextContent("orange");
      await expect.element(select).toMatchTextContent("Orange");

      select.element().focus();
      await userEvent.keyboard("a");

      await expect
        .element(
          page.getByRole("status", { name: `${labels.fruit} active item` }),
        )
        .toMatchTextContent("apple");
      await expect.element(select).toMatchTextContent("Apple");
    });

    // https://github.com/ariakit/ariakit/issues/6733
    test("typeahead updates the value for late renderer items", async () => {
      await page
        .getByRole("button", { name: labels.loadRenderedFruitOptions })
        .click();

      const select = page.getByRole("combobox", { name: labels.renderedFruit });
      await expect.element(select).toHaveFocus();
      await expect
        .element(page.getByRole("option", { name: "Apple" }))
        .not.toBeInTheDocument();
      await expect
        .element(
          page.getByRole("status", {
            name: `${labels.renderedFruit} active item`,
          }),
        )
        .toMatchTextContent("orange");
      await expect.element(select).toMatchTextContent("Orange");

      select.element().focus();
      await userEvent.keyboard("a");

      await expect
        .element(
          page.getByRole("status", {
            name: `${labels.renderedFruit} active item`,
          }),
        )
        .toMatchTextContent("apple");
      await expect.element(select).toMatchTextContent("Apple");
    });
  });
}
