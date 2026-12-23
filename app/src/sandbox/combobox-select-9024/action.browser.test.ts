import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

for (const component of ["ComboboxSelect", "Select"]) {
  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits the selected value after each action`, async () => {
    const form = page.getByRole("form", { name: `${component} sign-up` });
    const username = form.getByRole("textbox", { name: "Username" });
    const country = form.getByRole("combobox", { name: "Country" });
    const status = form.getByRole("status");

    await username.fill("ana");
    await country.click();
    await page.getByRole("option", { name: "Brazil" }).click();
    // The select renders again when its list closes, which hides the bug.
    await expect.element(page.getByRole("listbox")).toHaveLength(0);
    await form.getByRole("button", { name: "Create account" }).click();
    await expect.element(status).toHaveTextContent("This username is taken");
    await expect.element(country).toHaveTextContent("Brazil");

    // After an action that returns an error. The keyboard doesn't pass through
    // the select, because focus renders it again and hides the bug.
    await username.fill("ana.silva");
    await userEvent.keyboard("{Enter}");
    await expect
      .element(status)
      .toHaveTextContent("Created ana.silva in Brazil");

    // After an action that succeeds.
    await username.fill("ana.souza");
    await userEvent.keyboard("{Enter}");
    await expect
      .element(status)
      .toHaveTextContent("Created ana.souza in Brazil");
  });

  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits the selected value when an action adds its name`, async () => {
    const form = page.getByRole("form", { name: `${component} newsletter` });
    const status = form.getByRole("status");
    await form.getByRole("button", { name: "Subscribe" }).click();
    await expect.element(status).toHaveTextContent("Confirm the frequency");
    await form.getByRole("button", { name: "Confirm" }).click();
    await expect.element(status).toHaveTextContent("Frequency: Weekly");
  });
}
