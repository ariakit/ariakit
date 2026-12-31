import {
  Form,
  FormError,
  FormInput,
  FormLabel,
  FormSubmit,
  useFormStore,
  useFormSubmit,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import {
  input,
  inputError,
  inputField,
  inputLabel,
} from "@ariakit/ui/styles/input";
import { useState } from "react";

export default function Example() {
  const form = useFormStore({ defaultValues: { email: "" } });
  const [message, setMessage] = useState("");

  useFormSubmit(form, ({ values }) => {
    setMessage(`Added ${values.email}`);
  });

  return (
    <Form
      store={form}
      aria-label="Add guest"
      className="grid w-72 max-w-full gap-4"
    >
      <div {...inputField.jsx()}>
        <FormLabel name={form.names.email} {...inputLabel.jsx()}>
          Guest email
        </FormLabel>
        <FormInput
          name={form.names.email}
          type="email"
          required
          placeholder="guest@example.com"
          onInput={() => setMessage("")}
          {...input.jsx()}
        />
        <FormError name={form.names.email} {...inputError.jsx()} />
      </div>
      <FormSubmit {...button.jsx({ $layer: "brand" })}>Add guest</FormSubmit>
      <p role="status" className="min-h-lh text-sm wrap-anywhere">
        {message}
      </p>
    </Form>
  );
}
