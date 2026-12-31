import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("newly mounted content transitions from its initial opacity", async () => {
  const section = page.getByRole("region", {
    name: "Mixed transition and animation",
  });
  // The 10ms transition can finish before the click command returns.
  const properties: string[] = [];
  section.element().addEventListener("transitionrun", (event) => {
    if (event instanceof TransitionEvent) {
      properties.push(event.propertyName);
    }
  });
  await section.getByRole("button").click();
  await expect.poll(() => properties).toContain("opacity");
  await expect
    .element(section.getByText("Animated content"))
    .toHaveStyle("opacity: 1");
});
