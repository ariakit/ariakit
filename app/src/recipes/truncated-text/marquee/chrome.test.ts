import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the full title and artist in the name of each button", async () => {
  const queue = page.getByRole("region", { name: "Up next" });
  await expect
    .element(
      queue.getByRole("button", {
        name: "Everything We Left Behind in the Summer House by the Lake Lantern Coast and the Evening Choir",
      }),
    )
    .toBeInTheDocument();
  await expect
    .element(
      queue.getByRole("button", {
        name: "A Slow Walk Home Through the Rain After the Last Train Juniper Street",
      }),
    )
    .toBeInTheDocument();
});
