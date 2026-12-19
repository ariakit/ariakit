import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function tags() {
  // The combobox suggestions are options too, so only the ones inside the tag
  // list count as tags.
  return page
    .getByRole("listbox", { name: "Invitees" })
    .getByRole("option")
    .elements()
    .map((el) => el.textContent);
}

test("initial state", async () => {
  await expect.poll(tags).toEqual(["Abigail Patterson"]);
});

test("reset the value on selecting a tag from the combobox suggestions", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("combobox", { name: "Invitees" }))
    .toHaveFocus();
  await userEvent.keyboard("bella");
  await expect
    .element(page.getByRole("combobox"))
    .toHaveValue("bellawebb86@email.com");
  await userEvent.keyboard("{Enter}");
  await expect.poll(tags).toEqual(["Abigail Patterson", "Bella Webb"]);
  await expect.element(page.getByRole("combobox")).toHaveValue("");
});

test("the value should not reset when removing a tag from the tag list", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("combobox", { name: "Invitees" }))
    .toHaveFocus();
  await userEvent.keyboard("a");
  await expect.element(page.getByRole("combobox")).toHaveValue("a");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{Backspace}");
  await expect.poll(tags).toEqual([]);
  await expect.element(page.getByRole("combobox")).toHaveValue("a");
});

test("suggestions reset after selecting a tag", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("combobox", { name: "Invitees" }))
    .toHaveFocus();
  await userEvent.keyboard("dan");
  await expect
    .element(page.getByRole("option", { name: /Daniel Green / }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Enter}");
  await expect.poll(tags).toEqual(["Abigail Patterson", "Daniel Green"]);
  await userEvent.keyboard("{ArrowDown}");
  const abigail = page.getByRole("option", { name: /Abigail Patterson / });
  await expect.element(abigail).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(abigail).toHaveAttribute("data-active-item");
  await expect.element(abigail).toHaveAttribute("aria-selected", "true");
});

test("deselecting a tag should not highlight the input text if it is not the first combobox item", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("combobox", { name: "Invitees" }))
    .toHaveFocus();
  await userEvent.keyboard("aid");
  await expect
    .element(page.getByRole("combobox"))
    .toHaveValue("aidenfreeman91@email.com");
  await expect
    .element(page.getByRole("combobox"))
    .toHaveSelection("enfreeman91@email.com");
  await userEvent.keyboard("{Enter}");
  await expect.poll(tags).toEqual(["Abigail Patterson", "Aiden Freeman"]);
  await userEvent.keyboard("aid");
  await expect.element(page.getByRole("combobox")).toHaveValue("aid");
  await expect.element(page.getByRole("combobox")).not.toHaveSelection();
  await expect
    .element(page.getByRole("option", { name: /Aiden Freeman / }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("option", { name: /Aiden Freeman / }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.poll(tags).toEqual(["Abigail Patterson"]);
  await expect.element(page.getByRole("combobox")).toHaveValue("");
  await expect
    .element(page.getByRole("option", { name: /Aiden Freeman / }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("option", { name: /Aiden Freeman / }))
    .toHaveAttribute("aria-selected", "false");
  await expect
    .element(page.getByRole("option", { name: /Abigail Rivera / }))
    .toBeInTheDocument();
  await userEvent.keyboard("{ArrowUp}");
  await expect
    .element(page.getByRole("combobox"))
    .toHaveValue("abigailrivera35@email.com");
  await expect
    .element(page.getByRole("option", { name: /Abigail Rivera / }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("option", { name: /Abigail Rivera / }))
    .toHaveAttribute("aria-selected", "false");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox"))
    .toHaveValue("aidenfreeman91@email.com");
  await expect.element(page.getByRole("combobox")).not.toHaveSelection();
  await expect
    .element(page.getByRole("option", { name: /Aiden Freeman / }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("option", { name: /Aiden Freeman / }))
    .toHaveAttribute("aria-selected", "false");
});
