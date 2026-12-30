import * as Ariakit from "@ariakit/solid";
import { createUniqueId } from "solid-js";
import "./style.css";

export default function Example() {
  const id = createUniqueId();
  const form = Ariakit.createFormStore({ defaultValues: { color: "" } });

  Ariakit.useFormValidate(form, () => {
    if (!form.getValue(form.names.color)) {
      form.setError(form.names.color, "Please select a color.");
    }
  });

  Ariakit.useFormSubmit(form, async (state) => {
    alert(JSON.stringify(state.values));
  });

  return (
    <Ariakit.Form store={form} aria-labelledby={id} class="wrapper">
      <h2 id={id} class="heading">
        Preferences
      </h2>
      <Ariakit.FormRadioGroup class="radio-group">
        <Ariakit.FormGroupLabel class="radio-group-label">
          Favorite color
        </Ariakit.FormGroupLabel>
        <Ariakit.FormError name={form.names.color} class="error" />
        <label class="radio-label">
          <Ariakit.FormRadio name={form.names.color} value="red" />
          Red
        </label>
        <label class="radio-label">
          <Ariakit.FormRadio name={form.names.color} value="green" />
          Green
        </label>
        <label class="radio-label">
          <Ariakit.FormRadio name={form.names.color} value="blue" />
          Blue
        </label>
      </Ariakit.FormRadioGroup>
      <Ariakit.FormSubmit class="button">Submit</Ariakit.FormSubmit>
    </Ariakit.Form>
  );
}
