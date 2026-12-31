import * as ak from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const form = ak.createFormStore({ defaultValues: { email: "" } });
  const [fieldNameVisible, setFieldNameVisible] = createSignal(false);
  const [objectTag, setObjectTag] = createSignal<string>();

  // Exercise the same symbol lookup a renderer uses when checking for iterable
  // children, before displaying the string-like field name.
  const fieldName = () => {
    const name = form.names.email;
    Reflect.get(name, Symbol.iterator);
    return String(name);
  };

  return (
    <ak.Form store={form}>
      <ak.FormLabel name={form.names.email}>Email</ak.FormLabel>
      <ak.FormInput type="email" name={form.names.email} required />

      <button type="button" onClick={() => setFieldNameVisible(true)}>
        Show field name
      </button>
      {fieldNameVisible() && (
        <p>
          This value is submitted as <code>{fieldName()}</code>
        </p>
      )}

      <button
        type="button"
        onClick={() =>
          setObjectTag(Object.prototype.toString.call(form.names.email))
        }
      >
        Inspect field name
      </button>
      {objectTag() != null && <output>{objectTag()}</output>}
    </ak.Form>
  );
}
