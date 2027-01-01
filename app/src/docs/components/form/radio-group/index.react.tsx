import {
  Form,
  FormError,
  FormGroupLabel,
  FormRadio,
  FormRadioGroup,
  FormSubmit,
  useFormStore,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { inputErrorText } from "@ariakit/ui/styles/input";
import {
  radio,
  radioField,
  radioGroup,
  radioGroupLabel,
} from "@ariakit/ui/styles/radio";

export default function Example() {
  const form = useFormStore({ defaultValues: { color: "" } });
  return (
    <Form
      store={form}
      aria-label="Color survey"
      className="grid grid-cols-[minmax(0,20rem)] gap-4"
    >
      <FormRadioGroup {...radioGroup.jsx()}>
        <FormGroupLabel {...radioGroupLabel.jsx()}>
          Favorite color
        </FormGroupLabel>
        <label {...radioField.jsx()}>
          <FormRadio
            name={form.names.color}
            value="red"
            required
            {...radio.jsx()}
          />{" "}
          Red
        </label>
        <label {...radioField.jsx()}>
          <FormRadio
            name={form.names.color}
            value="blue"
            required
            {...radio.jsx()}
          />{" "}
          Blue
        </label>
        <FormError
          name={form.names.color}
          {...inputErrorText.jsx({ $text: "danger", $size: "sm" })}
        />
      </FormRadioGroup>
      <FormSubmit
        {...button.jsx({
          $layer: "brand",
          className: "min-w-20 justify-self-end",
        })}
      >
        Send
      </FormSubmit>
    </Form>
  );
}
