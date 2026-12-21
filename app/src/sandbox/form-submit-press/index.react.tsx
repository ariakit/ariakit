import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import {
  input,
  inputError,
  inputErrorText,
  inputField,
  inputLabel,
} from "@ariakit/ui/styles/input";

interface EmailFormProps extends Pick<ak.FormProps, "validateOnChange"> {
  label: string;
  submit: string;
}

// The message is taller than the button, so the button moves completely away
// from the pointer when the message appears or disappears.
function EmailForm({ label, submit, ...props }: EmailFormProps) {
  const form = ak.useFormStore({ defaultValues: { email: "" } });
  const failedCount = ak.useStoreState(form, "submitFailed");
  const succeededCount = ak.useStoreState(form, "submitSucceed");

  ak.useFormValidate(form, ({ values }) => {
    if (values.email.includes("@")) return;
    form.setError(
      form.names.email,
      "Enter your work email, such as jane@example.com, so that the people in your team can find you and share their projects with you.",
    );
  });

  return (
    <ak.Form
      store={form}
      aria-label={label}
      // Keeps the submission counts visible.
      resetOnSubmit={false}
      className="grid w-60 content-start justify-items-start gap-4"
      {...props}
    >
      <div {...inputField.jsx()}>
        <ak.FormLabel name={form.names.email} {...inputLabel.jsx()}>
          Email
        </ak.FormLabel>
        <ak.FormInput name={form.names.email} {...input.jsx()} />
        {/* TODO: Remove the minimum height when Form keeps the button in place
        during a press. */}
        <div {...inputError.jsx({ className: "min-h-24" })}>
          <ak.FormError name={form.names.email} {...inputErrorText.jsx()} />
        </div>
      </div>
      <ak.FormSubmit {...button.jsx({ $kind: "bevel" })}>
        {submit}
      </ak.FormSubmit>
      <p>{`Succeeded: ${succeededCount} | Failed: ${failedCount}`}</p>
    </ak.Form>
  );
}

export default function Example() {
  return (
    // The fixed height keeps the centered preview in place when a message
    // appears.
    <div className="flex h-100 gap-12">
      <EmailForm label="Sign up" submit="Sign up" />
      {/* An error stays visible until the field loses focus. */}
      <EmailForm label="Invite" submit="Send invite" validateOnChange={false} />
    </div>
  );
}
