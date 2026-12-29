import { select } from "@clack/prompts";
import { expect, test, vi } from "vitest";
import { askSides } from "./ask-sides.ts";
import { getTestPlan } from "./mcp/test-plan.ts";
import type { Conflict } from "./protocol.ts";

vi.mock("@clack/prompts", { spy: true });

// The folders come from `ariakit.json`, which another person can have written.
test("a path cannot control the terminal", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(select).mockResolvedValue("all-mine");
  const conflicts = ["a.ts", "b.ts"].map((name): Conflict => ({
    path: `src/\x1b]0;title\x07ui/${name}`,
    kind: "removed",
    parts: [],
  }));
  const { signal } = new AbortController();
  const answers = await askSides(getTestPlan({ conflicts }), signal);
  expect(answers).toEqual({ sides: new Map(), rest: "mine" });
  const [question] = vi.mocked(select).mock.lastCall ?? [];
  expect(question?.message).toBe(
    "Do you want to keep src/]0;titleui/a.ts? (1 of 2)",
  );
  expect(question?.options).toContainEqual({
    value: "all-new",
    label: "Take the new lines in all 2 files",
    hint: "deletes src/]0;titleui/a.ts, src/]0;titleui/b.ts",
  });
});
