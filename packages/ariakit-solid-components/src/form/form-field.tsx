import { FormControl, useFormControl } from "./form-control.tsx";

/** @deprecated Use FormControl instead. */
export const FormField = FormControl;
/** @deprecated Use useFormControl instead. */
export const useFormField = useFormControl;
export type {
  FormControlOptions as FormFieldOptions,
  FormControlProps as FormFieldProps,
} from "./form-control.tsx";
