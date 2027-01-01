import {
  Form,
  FormError,
  FormInput,
  FormLabel,
  FormSubmit,
  useFormStore,
  useFormSubmit,
} from "@ariakit/react";
import { InputField } from "@ariakit/ui/components/input.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { heading } from "@ariakit/ui/styles/heading";
import { input, inputErrorText, inputLabel } from "@ariakit/ui/styles/input";
import { useState } from "react";

export default function Example() {
  const [added, setAdded] = useState("");
  const form = useFormStore({ defaultValues: { name: "", email: "" } });

  useFormSubmit(form, (state) => {
    setAdded(state.values.email);
  });

  return (
    <Form
      store={form}
      aria-labelledby="add-participant"
      className="flex w-full max-w-80 min-w-0 flex-col gap-4"
    >
      <h2 id="add-participant" {...heading.jsx({ $level: 4 })}>
        Add a participant
      </h2>
      <InputField>
        <FormLabel name={form.names.name} {...inputLabel.jsx()}>
          Name
        </FormLabel>
        <FormInput name={form.names.name} required {...input.jsx()} />
        <FormError
          name={form.names.name}
          {...inputErrorText.jsx({ $text: "danger", $size: "sm" })}
        />
      </InputField>
      <InputField>
        <FormLabel name={form.names.email} {...inputLabel.jsx()}>
          Email
        </FormLabel>
        <FormInput
          type="email"
          name={form.names.email}
          required
          {...input.jsx()}
        />
        <FormError
          name={form.names.email}
          {...inputErrorText.jsx({ $text: "danger", $size: "sm" })}
        />
      </InputField>
      <div className="flex items-center justify-between gap-4">
        <p role="status" className="min-w-0 text-sm wrap-anywhere">
          {added && `${added} was added.`}
        </p>
        <FormSubmit {...button.jsx({ $layer: "brand", className: "min-w-20" })}>
          Add
        </FormSubmit>
      </div>
    </Form>
  );
}
