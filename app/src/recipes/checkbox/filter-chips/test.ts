import { expect, test } from "vitest";
import { page } from "vitest/browser";

function getRoles() {
  return page
    .getByRole("listitem")
    .elements()
    .map((item) => item.textContent);
}

test("shows the roles of the checked teams", async () => {
  const group = page.getByRole("group", { name: "Filter by team" });
  await expect
    .element(group.getByRole("checkbox", { name: "Engineering" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("2 open roles");
  expect(getRoles()).toEqual(["Frontend engineer", "Backend engineer"]);
  await group.getByText("Design").click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("3 open roles");
  expect(getRoles()).toEqual([
    "Product designer",
    "Frontend engineer",
    "Backend engineer",
  ]);
});

test("shows all roles without a filter", async () => {
  const group = page.getByRole("group", { name: "Filter by team" });
  await group.getByText("Support").click();
  await group.getByText("Engineering").click();
  // The count of one takes the singular.
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent(/^1 open role$/);
  await group.getByText("Support").click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("6 open roles");
  expect(getRoles()).toHaveLength(6);
});
