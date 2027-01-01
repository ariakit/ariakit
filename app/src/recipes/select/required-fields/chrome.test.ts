import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getPlace } from "#app/test-utils/browser/ariakit-ui.ts";

const form = page.getByRole("form", { name: "Book a visit" });
const reason = page.getByRole("combobox", { name: "Reason" });
const vet = page.getByRole("combobox", { name: "Vet" });
const submit = page.getByRole("button", { name: "Request a time" });
const status = page.getByRole("status");

async function choose(select: typeof reason, option: string) {
  await select.click();
  await page.getByRole("option", { name: option }).click();
  await expect.element(select).toMatchTextContent(option);
}

test("shows the error of the first empty field and focuses it", async () => {
  await expect.element(vet).toBeDisabled();
  await expect
    .element(vet)
    .toHaveAccessibleDescription("Choose a reason first.");
  const place = getPlace(submit, form);

  await submit.click();
  await expect.element(reason).toHaveFocus();
  await expect.element(reason).toHaveAttribute("aria-invalid", "true");
  await expect
    .element(reason)
    .toHaveAccessibleDescription("Choose a reason for the visit.");
  // The error takes the place of the hint, so the button stays in place.
  expect(getPlace(submit, form)).toEqual(place);

  await choose(reason, "Vaccination");
  await expect.element(reason).toHaveAttribute("aria-invalid", "false");
  // The next field isn't wrong before people send the form again.
  await expect.element(vet).toBeEnabled();
  await expect.element(vet).toHaveAttribute("aria-invalid", "false");

  await submit.click();
  await expect.element(vet).toHaveFocus();
  await expect.element(vet).toHaveAccessibleDescription("Choose a vet.");
  expect(getPlace(submit, form)).toEqual(place);

  // The choice alone doesn't send the form.
  await choose(vet, "Dr. Okafor");
  await expect.element(vet).toHaveAttribute("aria-invalid", "false");
  await expect
    .element(status)
    .toHaveTextContent("Free to cancel until the day before.");
  await submit.click();
  await expect
    .element(status)
    .toHaveTextContent("Dr. Okafor will text you a time today.");
});

test("offers the vets for the reason and answers the request", async () => {
  await choose(reason, "Dental cleaning");
  await expect
    .element(vet)
    .toHaveAccessibleDescription("2 of our vets do this.");
  await choose(vet, "Dr. Lindqvist");
  await submit.click();
  await expect
    .element(status)
    .toHaveTextContent("Dr. Lindqvist will text you a time today.");

  // Another reason can have other vets, so the choice starts again.
  await choose(reason, "Skin problem");
  await expect.element(vet).toMatchTextContent("Choose a vet");
  await expect
    .element(status)
    .toHaveTextContent("Free to cancel until the day before.");
  await vet.click();
  await expect.element(page.getByRole("option")).toHaveLength(1);
  await expect
    .element(page.getByRole("option"))
    .toMatchTextContent("Dr. Moreau");
});
