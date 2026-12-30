import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { flush, createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const minLength = 3;

interface CodePreviewProps {
  store: ak.FormStore<{ code: string }>;
}

function CodePreview({ store }: CodePreviewProps) {
  const code = ak.useFormValue<string>(store, store.names.code);
  return <output>Code: {code()}</output>;
}

export default function Example() {
  const [attempts, setAttempts] = createSignal(0);
  const form = ak.createFormStore({
    defaultValues: { code: "ABC" },
    setValues(values: { code: string }) {
      if (values.code.length >= minLength) return;
      // Renders the rejected value before the form restores the previous one.
      setAttempts((attempts) => attempts + 1);
      flush();
      form.setValue(form.names.code, "ABC");
    },
  });
  return (
    <ak.Form store={form} aria-label="Code" class="grid gap-2">
      <ak.FormLabel name={form.names.code}>Code</ak.FormLabel>
      <ak.FormInput name={form.names.code} {...styles(input)} />
      <ak.Button
        // Changes the value outside the click handler.
        onClick={() => setTimeout(() => form.setValue(form.names.code, "A"))}
        {...styles(button)}
      >
        Shorten
      </ak.Button>
      <CodePreview store={form} />
      <p>Rejected: {attempts()}</p>
    </ak.Form>
  );
}
