import * as ak from "@ariakit/react";
import {
  input,
  inputError,
  inputErrorText,
  inputField,
  inputLabel,
} from "@ariakit/ui/styles/input";
import { useEffect, useState } from "react";

const takenUsernames = ["marta"];

// Stands in for a lookup that already has the reply in its cache, so it settles
// before React renders.
async function isUsernameTaken(username: string) {
  return takenUsernames.includes(username);
}

// Saves the form when the user stops typing.
function useAutosave(submit: () => Promise<boolean>, value: string) {
  useEffect(() => {
    if (!value) return;
    const timeoutId = setTimeout(() => void submit(), 500);
    return () => clearTimeout(timeoutId);
  }, [submit, value]);
}

interface EmailErrors {
  email?: string | null;
}

function EmailForm() {
  const [errors, setErrors] = useState<EmailErrors>({});
  const form = ak.useFormStore({
    defaultValues: { email: "" },
    errors,
    setErrors,
  });
  const email = ak.useFormValue<string>(form, form.names.email);
  const submitSucceed = ak.useStoreState(form, "submitSucceed");
  const submitFailed = ak.useStoreState(form, "submitFailed");
  const [savedEmail, setSavedEmail] = useState("none");

  useAutosave(form.submit, email);

  ak.useFormValidate(form, ({ values }) => {
    if (values.email.includes("@")) return;
    // Workaround: a new errors object always reaches setErrors, even when the
    // message is the same as the visible one.
    form.setErrors((errors) => ({ ...errors, email: "Enter a valid email" }));
  });

  ak.useFormSubmit(form, ({ values }) => {
    setSavedEmail(values.email);
  });

  return (
    <ak.Form
      store={form}
      aria-label="Edit email"
      className="grid gap-4"
      // Keeps the typed email and the save counts visible.
      resetOnSubmit={false}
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
      <p>
        {`Saved email: ${savedEmail} | Succeeded: ${submitSucceed} | Failed: ${submitFailed}`}
      </p>
    </ak.Form>
  );
}

interface UsernameErrors {
  username?: string | null;
}

// Renders its own field and error instead of `FormInput` and `FormError`. React
// 19 then has no urgent update that also renders the controlled errors early.
function UsernameForm() {
  const [errors, setErrors] = useState<UsernameErrors>({});
  const form = ak.useFormStore({
    defaultValues: { username: "" },
    errors,
    setErrors,
  });
  const username = ak.useFormValue<string>(form, form.names.username);
  const submitSucceed = ak.useStoreState(form, "submitSucceed");
  const submitFailed = ak.useStoreState(form, "submitFailed");
  const [savedUsername, setSavedUsername] = useState("none");

  useAutosave(form.submit, username);

  ak.useFormValidate(form, async ({ values }) => {
    if (!(await isUsernameTaken(values.username))) return;
    // Workaround: a new errors object always reaches setErrors, even when the
    // message is the same as the visible one.
    form.setErrors((errors) => ({ ...errors, username: "Username is taken" }));
  });

  ak.useFormSubmit(form, ({ values }) => {
    setSavedUsername(values.username);
  });

  return (
    <ak.Form
      store={form}
      aria-label="Edit username"
      className="grid gap-4"
      // Keeps the typed username and the save counts visible.
      resetOnSubmit={false}
    >
      <div {...inputField.jsx()}>
        <label htmlFor="username" {...inputLabel.jsx()}>
          Username
        </label>
        <input
          id="username"
          value={username}
          aria-invalid={!!errors.username}
          aria-describedby="username-error"
          onChange={(event) => {
            form.setValue(form.names.username, event.target.value);
          }}
          {...input.jsx()}
        />
        <div {...inputError.jsx()}>
          <p id="username-error" {...inputErrorText.jsx()}>
            {errors.username}
          </p>
        </div>
      </div>
      <p>
        {`Saved username: ${savedUsername} | Succeeded: ${submitSucceed} | Failed: ${submitFailed}`}
      </p>
    </ak.Form>
  );
}

export default function Example() {
  return (
    <div className="grid gap-8">
      <EmailForm />
      <UsernameForm />
    </div>
  );
}
