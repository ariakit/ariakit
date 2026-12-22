---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Native form errors are set together

When a [`Form`](https://ariakit.com/reference/form) validates, it now sets the native validation errors of adjacent fields in one update. Before, it updated the errors once for each invalid field, and each update made every field read its state again, so forms with many invalid fields responded slowly to each key press.

The [`setErrors`](https://ariakit.com/reference/form-provider#seterrors) callback now receives these errors in one call instead of one call for each field, unless a [`useFormValidate`](https://ariakit.com/reference/use-form-validate) callback runs between the fields. These callbacks still run in the same order, and can still read and replace the errors of the fields before them.

The native validation of a field no longer sees the error of an adjacent field from the same validation, such as in `required={!!form.getError("email")}`, because the form reads both fields together. Use a [`useFormValidate`](https://ariakit.com/reference/use-form-validate) callback for this rule.
