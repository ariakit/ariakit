import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import {
  input,
  inputError,
  inputErrorText,
  inputField,
  inputLabel,
} from "@ariakit/ui/styles/input";
import { createSignal } from "solid-js";

export default function Example() {
  const form = ak.createFormStore({ defaultValues: { email: "invalid" } });
  const submitSucceed = ak.useStoreState(form, "submitSucceed");
  const submitFailed = ak.useStoreState(form, "submitFailed");
  let inputRef: HTMLInputElement | undefined;
  let checkCount = 0;
  const [sentEmail, setSentEmail] = createSignal("none");

  ak.useFormValidate(form, async ({ values }) => {
    checkCount += 1;
    if (checkCount > 1) {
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
    requestAnimationFrame(() => inputRef?.blur());
  };

  return (
    <ak.Form
      store={form}
      aria-label="Sign up"
      class="grid gap-4"
      // Keeps the submission counts visible.
      resetOnSubmit={false}
      onSubmit={dismissKeyboard}
    >
      <div {...inputField.html()}>
        <ak.FormLabel name={form.names.email} {...inputLabel.html()}>
          Email
        </ak.FormLabel>
        <ak.FormInput
          ref={(node) => {
            inputRef = node;
          }}
          name={form.names.email}
          {...input.html()}
        />
        <div {...inputError.html()}>
          <ak.FormError name={form.names.email} {...inputErrorText.html()} />
        </div>
      </div>
      <ak.FormSubmit {...button.html({ $lightnessPush: true })}>
        Sign up
      </ak.FormSubmit>
      <p>
        {`Sent: ${sentEmail()} | Succeeded: ${submitSucceed()} | Failed: ${submitFailed()}`}
      </p>
    </ak.Form>
  );
}
