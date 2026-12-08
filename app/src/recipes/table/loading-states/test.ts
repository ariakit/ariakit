import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("shows the rows, the loading state, the empty state, and the error state", async () => {
  expect(q.table("API keys")).toHaveAttribute("aria-busy", "false");
  expect(q.rowheader("Production server")).toBeInTheDocument();

  await click(q.radio("Loading"));
  expect(q.table("API keys")).toHaveAttribute("aria-busy", "true");

  await click(q.radio("Loaded"));
  expect(q.table("API keys")).toHaveAttribute("aria-busy", "false");
  // The placeholders stay for at least 200ms after loading starts, so the data
  // shows after the click.
  expect(await q.rowheader.wait("Production server")).toBeInTheDocument();

  await click(q.radio("Empty"));
  expect(q.text("No API keys yet")).toBeInTheDocument();
  expect(q.button("Create key")).toBeInTheDocument();
  expect(q.rowheader.maybe("Production server")).not.toBeInTheDocument();

  await click(q.radio("Error"));
  expect(q.alert()).toHaveTextContent("Couldn't load the API keys");

  await click(q.button("Try again"));
  expect(q.radio("Loading")).toBeChecked();
  expect(q.table("API keys")).toHaveAttribute("aria-busy", "true");
  // The button leaves with the error, so focus moves to the heading.
  expect(q.heading("API keys")).toHaveFocus();
});
