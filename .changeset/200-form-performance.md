---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster forms with many fields

[`Form`](https://ariakit.com/reference/form) components now read only the state of their own field when the form changes. The cost of a validation used to grow with the square of the number of fields, so forms with many invalid fields responded slowly to each key press. In a form with 200 empty required fields, the Interaction to Next Paint (INP) is now 60% lower for typing in a field, 40% lower for moving to the next field, and 55% lower for adding two fields.

- **Typing and moving between fields.** An error, touched state, or value that changes for one field no longer makes every [`FormControl`](https://ariakit.com/reference/form-control), [`FormInput`](https://ariakit.com/reference/form-input), [`FormCheckbox`](https://ariakit.com/reference/form-checkbox), [`FormRadio`](https://ariakit.com/reference/form-radio), and [`FormError`](https://ariakit.com/reference/form-error) check its own state. This also applies to [`useFormValue`](https://ariakit.com/reference/use-form-value).

- **Adding fields.** Labels and controls no longer search all the fields of the form to find each other, so it takes less time to add a field to a long form, such as with [`FormPush`](https://ariakit.com/reference/form-push).
