/**
 * Undo and redo manager utilities.
 * @module Undo utilities
 */

type Callback = void | (() => Callback | Promise<Callback>);

interface CreateUndoManagerOptions {
  limit?: number;
}

function createUndoCallback(callback: Callback) {
  return async () => {
    const redo = await callback?.();
    return createUndoCallback(async () => {
      await redo?.();
      return callback;
    });
  };
}

/**
 * Shared undo manager instance.
 */
export const UndoManager = createUndoManager();

/**
 * Creates an undo manager with undo and redo stacks.
 */
export function createUndoManager({
  limit = 100,
}: CreateUndoManagerOptions = {}) {
  const undoStack: Callback[] = [];
  let redoStack: Callback[] = [];
  const syncBatch = Symbol();
  let currentGroup: string | typeof syncBatch | null = null;

  const canUndo = () => undoStack.length > 0;

  const canRedo = () => redoStack.length > 0;

  const undo = async () => {
    if (!canUndo()) return;
    currentGroup = null;
    redoStack.push(await undoStack.pop()?.());
  };

  const redo = async () => {
    if (!canRedo()) return;
    currentGroup = null;
    undoStack.push(await redoStack.pop()?.());
  };

  const execute = async (callback: Callback, group?: string) => {
    if (!callback) return;

    const result = callback();
    const synchronous = typeof result === "function";
    const undoCallback = synchronous ? result : await result;
    if (!undoCallback) return;
    redoStack = [];

    // A single input event can add several tags and then reset the input. Keep
    // these synchronous changes together until the next microtask.
    const sameBatch = synchronous && currentGroup === syncBatch;
    const sameGroup = sameBatch || group === currentGroup;
    const currentUndo = sameGroup ? undoStack.pop() : undefined;
    currentGroup = group ?? (synchronous ? syncBatch : null);
    if (currentGroup === syncBatch && !sameBatch) {
      queueMicrotask(() => {
        if (currentGroup === syncBatch) {
          currentGroup = null;
        }
      });
    }

    const entry = createUndoCallback(async () => {
      await undoCallback();
      const currentRedo = await currentUndo?.();
      return async () => {
        await currentRedo?.();
        await callback();
      };
    });
    undoStack.push(entry);
    while (undoStack.length > limit) {
      undoStack.shift();
    }
  };

  return {
    canUndo,
    canRedo,
    undo,
    redo,
    execute,
  };
}
