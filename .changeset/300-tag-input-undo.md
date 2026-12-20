---
"@ariakit/react-components": patch
---

Fixed `TagInput` grouping edits from separate fields together or splitting a typing group after a paste that added no tags. Undo now restores the text when a tag and its delimiter arrive in one input event.
