---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster forms with many fields

[`Form`](https://ariakit.com/reference/form) components now read only the state of their own field when the form changes. The cost of a validation used to grow with the square of the number of fields, so forms with many invalid fields responded slowly to each key press. In a Chrome benchmark that compares all the changes in this version with the previous one, a form with 200 empty required fields has less than half the Interaction to Next Paint (INP) for typing in a field, moving to the next field, and adding two fields.

- **Typing and moving between fields.** An error, touched state, or value that changes for one field no longer makes every [`FormControl`](https://ariakit.com/reference/form-control), [`FormInput`](https://ariakit.com/reference/form-input), [`FormCheckbox`](https://ariakit.com/reference/form-checkbox), [`FormRadio`](https://ariakit.com/reference/form-radio), and [`FormError`](https://ariakit.com/reference/form-error) check its own state. This also applies to [`useFormValue`](https://ariakit.com/reference/use-form-value).

- **Adding fields.** Labels and controls no longer search all the fields of the form to find each other, so a long form responds sooner when you add a field, such as with [`FormPush`](https://ariakit.com/reference/form-push).
