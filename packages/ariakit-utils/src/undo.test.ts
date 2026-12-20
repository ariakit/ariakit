import { expect, test } from "vitest";
import { createUndoManager } from "./undo.ts";

function createUndoableAction(log: string[], value: string) {
  return () => {
    log.push(`do:${value}`);
    return () => {
      log.push(`undo:${value}`);
    };
  };
}

test("clears the redo stack after executing a new action", async () => {
  const log: string[] = [];
  const manager = createUndoManager();

  await manager.execute(createUndoableAction(log, "one"));
  await manager.undo();
  expect(manager.canRedo()).toBe(true);

  await manager.execute(createUndoableAction(log, "two"));

  expect(manager.canRedo()).toBe(false);
  await manager.redo();
  expect(log).toEqual(["do:one", "undo:one", "do:two"]);
});

test("groups consecutive actions under the same group", async () => {
  const log: string[] = [];
  const manager = createUndoManager();

  await manager.execute(createUndoableAction(log, "one"), "group");
  await manager.execute(createUndoableAction(log, "two"), "group");

  expect(manager.canUndo()).toBe(true);

  await manager.undo();

  expect(manager.canUndo()).toBe(false);
  expect(manager.canRedo()).toBe(true);
  expect(log).toEqual(["do:one", "do:two", "undo:two", "undo:one"]);
});

test("does not start a group with an action that changes nothing", async () => {
  const log: string[] = [];
  const manager = createUndoManager();

  await manager.execute(createUndoableAction(log, "bold"), "weight");
  await manager.execute(() => {}, "size");
  await manager.execute(createUndoableAction(log, "16pt"), "size");
  await manager.undo();

  expect(log).toEqual(["do:bold", "do:16pt", "undo:16pt"]);
  await manager.redo();
  expect(log).toEqual(["do:bold", "do:16pt", "undo:16pt", "do:16pt"]);
});

test("keeps the previous group when an action changes nothing", async () => {
  const log: string[] = [];
  const manager = createUndoManager();

  await manager.execute(createUndoableAction(log, "one"), "group");
  await manager.execute(() => {}, "other");
  await manager.execute(createUndoableAction(log, "two"), "group");
  await manager.undo();

  expect(log).toEqual(["do:one", "do:two", "undo:two", "undo:one"]);
});

test.each([
  ["a", "b"],
  ["b", "a"],
] as const)(
  "undoes overlapping actions separately when %s finishes before %s",
  async (first, last) => {
    const log: string[] = [];
    const manager = createUndoManager({ limit: 2 });
    await manager.execute(createUndoableAction(log, "old"));

    const ready = {
      a: Promise.withResolvers<void>(),
      b: Promise.withResolvers<void>(),
    };
    const execute = (name: "a" | "b") =>
      manager.execute(() =>
        ready[name].promise.then(createUndoableAction(log, name)),
      );
    const pending = { a: execute("a"), b: execute("b") };
    ready[first].resolve();
    await pending[first];
    ready[last].resolve();
    await pending[last];

    await manager.undo();
    expect(log).toEqual([
      "do:old",
      `do:${first}`,
      `do:${last}`,
      `undo:${last}`,
    ]);
    await manager.undo();
    expect(log.at(-1)).toBe(`undo:${first}`);
    expect(manager.canUndo()).toBe(false);
    await manager.redo();
    expect(log.at(-1)).toBe(`do:${first}`);
  },
);

test("keeps ungrouped actions within the configured limit", async () => {
  const log: string[] = [];
  const manager = createUndoManager({ limit: 2 });

  await manager.execute(createUndoableAction(log, "one"));
  await manager.execute(createUndoableAction(log, "two"));
  await manager.execute(createUndoableAction(log, "three"));

  await manager.undo();
  await manager.undo();

  expect(manager.canUndo()).toBe(false);

  await manager.undo();

  expect(log).toEqual([
    "do:one",
    "do:two",
    "do:three",
    "undo:three",
    "undo:two",
  ]);
});

test("keeps grouped actions within the limit without dropping unrelated actions", async () => {
  const log: string[] = [];
  const manager = createUndoManager({ limit: 2 });

  await manager.execute(createUndoableAction(log, "one"));
  await manager.execute(createUndoableAction(log, "two"), "group");
  await manager.execute(createUndoableAction(log, "three"), "group");

  await manager.undo();

  expect(manager.canUndo()).toBe(true);

  await manager.undo();

  expect(manager.canUndo()).toBe(false);
  expect(log).toEqual([
    "do:one",
    "do:two",
    "do:three",
    "undo:three",
    "undo:two",
    "undo:one",
  ]);
});
