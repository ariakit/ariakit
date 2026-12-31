import * as Ariakit from "@ariakit/solid";

export default function Example() {
  const form = Ariakit.createFormStore({
    defaultValues: {
      // integer-like property name
      "123": true,
      // non integer-like property name
      safe: true,
    },
  });

  return (
    <Ariakit.Form store={form}>
      <Ariakit.FormLabel name={form.names["123"]}>
        {String(form.names["123"])}
        <Ariakit.FormCheckbox name={form.names["123"]} />
      </Ariakit.FormLabel>
      <Ariakit.FormLabel name={form.names.safe}>
        {String(form.names.safe)}
        <Ariakit.FormCheckbox name={form.names.safe} />
      </Ariakit.FormLabel>
    </Ariakit.Form>
  );
}
