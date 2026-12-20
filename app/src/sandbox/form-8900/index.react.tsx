import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import {
  input,
  inputError,
  inputErrorText,
  inputField,
  inputLabel,
} from "@ariakit/ui/styles/input";
import { useRef, useState } from "react";

export default function Example() {
  const form = ak.useFormStore({ defaultValues: { email: "invalid" } });
  const submitSucceed = ak.useStoreState(form, "submitSucceed");
  const submitFailed = ak.useStoreState(form, "submitFailed");
  const submitting = ak.useStoreState(form, "submitting");
  const inputRef = useRef<HTMLInputElement>(null);
  const checkCountRef = useRef(0);
  const [sentEmail, setSentEmail] = useState("none");

  ak.useFormValidate(form, async ({ values }) => {
    checkCountRef.current += 1;
    if (checkCountRef.current > 1) {
      // Only the first reply is fast, so a check that starts on blur is still
      // pending when the submission reads the result of its own check.
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
    if (values.email.includes("@")) return;
    form.setError(form.names.email, "Enter a valid email");
  });

  ak.useFormSubmit(form, ({ values }) => {
    setSentEmail(values.email);
  });

  const dismissKeyboard = () => {
    requestAnimationFrame(() => inputRef.current?.blur());
  };

  return (
    <ak.Form
      store={form}
      aria-label="Sign up"
      className="grid gap-4"
      // Keeps the submission counts visible.
      resetOnSubmit={false}
      // TODO: Remove after https://github.com/ariakit/ariakit/issues/8900
      validateOnBlur={!submitting}
      onSubmit={dismissKeyboard}
    >
      <div {...inputField.jsx()}>
        <ak.FormLabel name={form.names.email} {...inputLabel.jsx()}>
          Email
        </ak.FormLabel>
        <ak.FormInput ref={inputRef} name={form.names.email} {...input.jsx()} />
        <div {...inputError.jsx()}>
          <ak.FormError name={form.names.email} {...inputErrorText.jsx()} />
        </div>
      </div>
      <ak.FormSubmit {...button.jsx({ $kind: "bevel" })}>Sign up</ak.FormSubmit>
      <p>
        {`Sent: ${sentEmail} | Succeeded: ${submitSucceed} | Failed: ${submitFailed}`}
      </p>
    </ak.Form>
  );
}
