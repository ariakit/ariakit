import * as Ariakit from "@ariakit/solid";
import type { ComponentProps, JSX } from "@solidjs/web";
import { clsx } from "clsx";
import { omit } from "solid-js";
import { Select } from "./select.solid.tsx";
import type { SelectProps } from "./select.solid.tsx";

export { createFormStore, useFormSubmit } from "@ariakit/solid";

export function Form(props: Ariakit.FormProps) {
  return <Ariakit.Form {...props} class={clsx("wrapper", props.class)} />;
}

export interface FormFieldProps extends ComponentProps<"div"> {
  name: Ariakit.FormControlProps["name"];
  label: JSX.Element;
}

export function FormField(props: FormFieldProps) {
  const rest = omit(props, "name", "label", "children");
  return (
    <div {...rest} class={clsx("field", props.class)}>
      <Ariakit.FormLabel name={props.name}>{props.label}</Ariakit.FormLabel>
      {props.children}
      <Ariakit.FormError name={props.name} class="error" />
    </div>
  );
}

export function FormInput(props: Ariakit.FormInputProps) {
  return <Ariakit.FormInput {...props} class={clsx("input", props.class)} />;
}

export function FormSubmit(props: Ariakit.FormSubmitProps) {
  return (
    <Ariakit.FormSubmit
      {...props}
      class={clsx("button primary", props.class)}
    />
  );
}

export interface FormSelectProps extends Omit<
  SelectProps,
  "name" | "value" | "setValue" | "onWidgetBlur"
> {
  name: Ariakit.FormControlProps["name"];
}

export function FormSelect(props: FormSelectProps) {
  const form = Ariakit.useFormContext();
  if (!form) throw new Error("FormSelect must be used within a Form");
  const value = Ariakit.useFormValue<string>(form, () => props.name);
  const rest = omit(props, "name");
  return (
    <Ariakit.FormControl<"button">
      name={props.name}
      touchOnBlur={false}
      render={(field) => (
        <Select
          {...rest}
          {...omit(field, "form", "disabled", "name")}
          name={String(props.name)}
          value={value()}
          setValue={(next) => form.setValue(props.name, next)}
          onWidgetBlur={() => form.setFieldTouched(props.name, true)}
        />
      )}
    />
  );
}
