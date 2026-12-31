import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { omit, onSettled, createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

interface NameFieldProps extends Ariakit.FormInputProps {
  store: Ariakit.FormStore;
  label: string;
}

function RequiredField(props: NameFieldProps) {
  const { store, label, name } = props;
  const rest = omit(props, "store", "label", "name");
  Ariakit.useFormValidate(store, () => {
    if (!store.getValue(name)) {
      store.setError(name, `${store.getError(name)} - Field 1`);
    }
  });
  Ariakit.useFormValidate(store, () => {
    if (!store.getValue(name)) {
      store.setError(name, `${store.getError(name)} - Field 2`);
    }
  });
  Ariakit.useFormSubmit(store, async () => {
    await Promise.resolve();
    store.setError(name, "Field");
  });

  return (
    <div class="field">
      <Ariakit.FormLabel name={name}>{label}</Ariakit.FormLabel>
      <Ariakit.FormInput name={name} class="input" required {...rest} />
      <Ariakit.FormError name={name} class="error" />
    </div>
  );
}

interface FormProps extends Ariakit.FormProps {
  requiredNames: Array<NameFieldProps["name"]>;
}

function RequiredForm(props: FormProps) {
  const { store, requiredNames } = props;
  const rest = omit(props, "store", "requiredNames");
  if (!store) {
    throw new Error("A form store is required");
  }

  // Run after the field callbacks, even for fields added later.
  Ariakit.useFormValidate(
    store,
    () => {
      for (const name of requiredNames) {
        if (!store.getValue(name)) {
          store.setError(name, `${store.getError(name)} - Abstract Form`);
        }
      }
    },
    { order: 1 },
  );
  Ariakit.useFormSubmit(
    store,
    () => {
      for (const name of requiredNames) {
        store.setError(name, `${store.getError(name)} - Abstract Form 1`);
      }
    },
    { order: 1 },
  );
  Ariakit.useFormSubmit(
    store,
    () => {
      for (const name of requiredNames) {
        store.setError(name, `${store.getError(name)} - Abstract Form 2`);
      }
    },
    { order: 1 },
  );

  return <Ariakit.Form store={store} {...rest} />;
}

export default function Example() {
  const [showEmail, setShowEmail] = createSignal(false);
  const form = Ariakit.createFormStore({
    defaultValues: { name: "", email: "" },
  });
  const requiredNames = [form.names.name, form.names.email];

  Ariakit.useFormValidate(
    form,
    () => {
      for (const name of requiredNames) {
        if (!form.getValue(name)) {
          form.setError(name, `${form.getError(name)} - Form`);
        }
      }
    },
    { order: 2 },
  );

  Ariakit.useFormSubmit(
    form,
    () => {
      for (const name of requiredNames) {
        form.setError(name, `${form.getError(name)} - Form 1`);
      }
    },
    { order: 2 },
  );

  Ariakit.useFormSubmit(
    form,
    () => {
      for (const name of requiredNames) {
        form.setError(name, `${form.getError(name)} - Form 2`);
      }
    },
    { order: 2 },
  );

  onSettled(() => {
    // Mount after effects register initial callbacks to test queue updates.
    setShowEmail(true);
  });

  return (
    <RequiredForm store={form} requiredNames={requiredNames} class="wrapper">
      <RequiredField store={form} name={form.names.name} label="Name" />
      {showEmail() && (
        <RequiredField store={form} name={form.names.email} label="Email" />
      )}
      <Ariakit.FormSubmit class="button">Submit</Ariakit.FormSubmit>
      <Ariakit.Button
        {...styles(button)}
        onClick={() => setShowEmail(!showEmail())}
      >
        {showEmail() ? "Hide email" : "Show email"}
      </Ariakit.Button>
    </RequiredForm>
  );
}
