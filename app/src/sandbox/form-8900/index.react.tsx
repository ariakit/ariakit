import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { useRef, useState } from "react";

export default function Example() {
  const form = ak.useFormStore({ defaultValues: { email: "invalid" } });
  const email = useRef<HTMLInputElement>(null);
  const failed = ak.useStoreState(form, "submitFailed");
  const succeeded = ak.useStoreState(form, "submitSucceed");
  const [sent, setSent] = useState("nothing");

  ak.useFormValidate(form, async ({ values }) => {
    // Let the blur check finish after both the validation and submission
    // frames.
    if (!email.current?.matches(":focus")) {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    }
    if (!values.email.includes("@")) {
      form.setError(form.names.email, "Missing @");
    }
  });

  ak.useFormSubmit(form, ({ values }) => setSent(values.email));

  return (
    <ak.Form
      store={form}
      resetOnSubmit={false}
      validateOnBlur={false}
      validateOnChange={false}
      onSubmit={() => requestAnimationFrame(() => email.current?.blur())}
      className="grid gap-2"
    >
      <ak.FormLabel name={form.names.email}>Email</ak.FormLabel>
      <ak.FormInput {...input.jsx()} ref={email} name={form.names.email} />
      <ak.FormError name={form.names.email} />
      <ak.FormSubmit {...button.jsx({ $kind: "bevel" })}>Save</ak.FormSubmit>
      <output>
        Sent: {sent} · Failed: {failed} · Succeeded: {succeeded}
      </output>
    </ak.Form>
  );
}
