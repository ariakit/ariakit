import {
  Form,
  FormError,
  FormInput,
  FormLabel,
  FormSubmit,
  createFormStore,
  useFormSubmit,
} from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import {
  input,
  inputError,
  inputField,
  inputLabel,
} from "@ariakit/ui/styles/input";
import { createSignal } from "solid-js";

export default function Example() {
  const form = createFormStore({ defaultValues: { email: "" } });
  const [message, setMessage] = createSignal("");

  useFormSubmit(form, ({ values }) => {
    setMessage(`Added ${values.email}`);
  });

  return (
    <Form
      store={form}
      aria-label="Add guest"
      class="grid w-72 max-w-full gap-4"
    >
      <div {...inputField.html()}>
        <FormLabel name={form.names.email} {...inputLabel.html()}>
          Guest email
        </FormLabel>
        <FormInput
          name={form.names.email}
          type="email"
          required
          placeholder="guest@example.com"
          onInput={() => setMessage("")}
          {...input.html()}
        />
        <FormError name={form.names.email} {...inputError.html()} />
      </div>
      <FormSubmit {...button.html({ $layer: "brand" })}>Add guest</FormSubmit>
      <p role="status" class="min-h-lh text-sm wrap-anywhere">
        {message()}
      </p>
    </Form>
  );
}
