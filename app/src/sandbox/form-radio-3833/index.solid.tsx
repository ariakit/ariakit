import * as ak from "@ariakit/solid";

export default function Example() {
  const form = ak.createFormStore({ defaultValues: { color: "" } });

  ak.useFormValidate(form, () => {
    if (!form.getValue(form.names.color)) {
      form.setError(form.names.color, "Please select a color.");
    }
  });

  ak.useFormSubmit(form, async (state) => {
    alert(JSON.stringify(state.values));
  });

  return (
    <ak.Form store={form}>
      <ak.RadioProvider>
        <ak.FormRadioGroup>
          <ak.FormGroupLabel>Favorite color</ak.FormGroupLabel>
          <ak.FormError name={form.names.color} />
          <label>
            <ak.FormRadio name={form.names.color} value="red" />
            Red
          </label>
          <label>
            <ak.FormRadio name={form.names.color} value="green" />
            Green
          </label>
          <label>
            <ak.FormRadio name={form.names.color} value="blue" />
            Blue
          </label>
        </ak.FormRadioGroup>
      </ak.RadioProvider>
      <ak.FormSubmit>Submit</ak.FormSubmit>
    </ak.Form>
  );
}
