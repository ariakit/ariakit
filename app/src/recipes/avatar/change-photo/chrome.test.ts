import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>';

test("previews the chosen photo", async () => {
  // The photo is decorative and the input is hidden, so neither has a role to
  // query.
  const photo = page.getByCss("img");
  const input = page.getByCss("input[type=file]");
  await expect
    .element(photo)
    .toHaveAttribute("src", expect.stringMatching(/^https:/));
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("JPG or PNG");
  await userEvent.upload(
    input,
    new File([svg], "me.svg", { type: "image/svg+xml" }),
  );
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Selected me.svg");
  await expect
    .element(photo)
    .toHaveAttribute("src", expect.stringMatching(/^blob:/));
  await expect.element(photo).toHaveAttribute("data-loaded");
});

test("opens the file picker from the photo and from the button", async () => {
  const input = page.getByCss("input[type=file]");
  // Keep the picker of the system closed.
  const onClick = vi.fn((event: Event) => event.preventDefault());
  input.element().addEventListener("click", onClick);
  await page.getByCss("img").click();
  expect(onClick).toHaveBeenCalledTimes(1);
  await page.getByRole("button", { name: "Change photo" }).click();
  expect(onClick).toHaveBeenCalledTimes(2);
});
