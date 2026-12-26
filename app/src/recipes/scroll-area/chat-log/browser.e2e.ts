import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("moves the log of a served page to its latest message", async ({
    page,
  }) => {
    const log = page.getByRole("log", { name: "Messages" });
    await test.expect(log).toHaveAttribute("data-at-end");
    await test
      .expect(log.getByText("Perfect. I will publish the page"))
      .toBeInViewport({ ratio: 1 });
  });
});
