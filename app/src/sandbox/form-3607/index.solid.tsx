import * as ak from "@ariakit/solid";
import { Repeat } from "solid-js";

interface Item {
  name: string;
}

export default function Example() {
  const form = ak.createFormStore({
    defaultValues: {
      items: [{ name: "" }, { name: "" }] as Item[],
    },
  });

  ak.useFormValidate(form, () => {
    const items = form.getValue(form.names.items);
    for (const [i, item] of items.entries()) {
      const name = form.names.items[i]?.name;
      if (!name) continue;
      if (!item.name) {
        form.setError(name, "Name is required");
      }
    }
  });

  ak.useFormSubmit(form, async (state) => {
    alert(JSON.stringify(state.values));
  });

  const items = ak.useStoreState(form, (state) => state.values.items);

  return (
    <ak.Form store={form}>
      <Repeat count={items().length}>
        {(index) => {
          const name = form.names.items[index]?.name;
          if (!name) return null;
          return (
            <>
              <ak.FormLabel name={name}>Item {index + 1} name</ak.FormLabel>
              <ak.FormInput name={name} />
              <ak.FormError name={name} />
            </>
          );
        }}
      </Repeat>
      <ak.FormSubmit>Submit</ak.FormSubmit>
    </ak.Form>
  );
}
