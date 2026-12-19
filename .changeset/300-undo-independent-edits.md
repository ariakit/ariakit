---
"@ariakit/utils": patch
---

Fixed `createUndoManager` undoing unrelated edits together when an action made no changes or when ungrouped asynchronous actions overlapped.
