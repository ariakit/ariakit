import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import {
  input,
  inputError,
  inputErrorText,
  inputField,
  inputLabel,
} from "@ariakit/ui/styles/input";
import { useState } from "react";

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
        <div {...inputError.jsx()}>
          <ak.FormError name={form.names.email} {...inputErrorText.jsx()} />
        </div>
      </div>
      <ak.FormSubmit {...button.jsx({ $kind: "bevel" })}>
        {submit}
      </ak.FormSubmit>
      <a href="#terms" tabIndex={0} className="underline">
        Terms
      </a>
      <p>{`Succeeded: ${succeededCount} | Failed: ${failedCount}`}</p>
    </ak.Form>
  );
}

// Shows only the error of the last focused field.
function ProfileForm() {
  const form = ak.useFormStore({ defaultValues: { name: "", username: "" } });
  const [activeName, setActiveName] = useState(form.names.name);

  ak.useFormValidate(form, ({ values }) => {
    if (!values.name) {
      form.setError(form.names.name, "Enter your name.");
    }
    if (!values.username) {
      form.setError(form.names.username, "Enter your username.");
    }
  });

  const renderField = (name: typeof activeName, label: string) => (
    <div {...inputField.jsx()}>
      <ak.FormLabel name={name} {...inputLabel.jsx()}>
        {label}
      </ak.FormLabel>
      <ak.FormInput
        name={name}
        onFocus={() => setActiveName(name)}
        {...input.jsx()}
      />
    </div>
  );

  return (
    <ak.Form
      store={form}
      aria-label="Profile"
      className="grid w-60 content-start justify-items-start gap-4"
    >
      {renderField(form.names.name, "Name")}
      {renderField(form.names.username, "Username")}
      <ak.FormSubmit {...button.jsx({ $kind: "bevel" })}>Save</ak.FormSubmit>
      <div {...inputError.jsx({ className: "min-h-6" })}>
        <ak.FormError name={activeName} {...inputErrorText.jsx()} />
      </div>
    </ak.Form>
  );
}

export default function Example() {
  return (
    <div className="grid gap-12">
      {/* The fixed height keeps the centered preview in place when a message
      appears. */}
      <div className="flex h-100 gap-12">
        <EmailForm label="Sign up" submit="Sign up" />
        {/* An error stays visible until the field loses focus. */}
        <EmailForm
          label="Invite"
          submit="Send invite"
          validateOnChange={false}
        />
      </div>
      <ProfileForm />
    </div>
  );
}
