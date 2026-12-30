import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { useState } from "react";
import { flushSync } from "react-dom";

const minLength = 3;

interface CodePreviewProps {
  store: ak.FormStore<{ code: string }>;
}

function CodePreview({ store }: CodePreviewProps) {
  const code = ak.useFormValue<string>(store, store.names.code);
  return <output>Code: {code}</output>;
}

export default function Example() {
  const [attempts, setAttempts] = useState(0);
  const form = ak.useFormStore({
    defaultValues: { code: "ABC" },
    setValues(values: { code: string }) {
      if (values.code.length >= minLength) return;
      // Renders the rejected value before the form restores the previous one.
      flushSync(() => setAttempts((attempts) => attempts + 1));
      form.setValue(form.names.code, "ABC");
    },
  });
  return (
    <ak.Form store={form} aria-label="Code" className="grid gap-2">
      <ak.FormLabel name={form.names.code}>Code</ak.FormLabel>
      <ak.FormInput name={form.names.code} {...input.jsx()} />
      <ak.Button
        // Changes the value outside a React event.
        onClick={() => setTimeout(() => form.setValue(form.names.code, "A"))}
        {...button.jsx()}
      >
        Shorten
      </ak.Button>
      <CodePreview store={form} />
      <p>Rejected: {attempts}</p>
    </ak.Form>
  );
}
