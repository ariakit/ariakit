import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

const noErrors = {};
const taken = { email: "Email already registered" };

const modes = {
  default: { label: "Control errors and blur immediately", next: "immediate" },
  immediate: { label: "Control errors and delay blur", next: "delayed" },
  delayed: { label: "Use uncontrolled errors", next: "default" },
} as const;

type Mode = keyof typeof modes;

function Signup({ mode }: { mode: Mode }) {
  const immediate = mode === "immediate";
  const [errors, setErrors] = useState<{ email?: string | null }>(noErrors);
  const form = ak.useFormStore({
    defaultValues: { email: "invalid", nickname: "" },
    defaultTouched: { email: true },
    ...(mode === "default" ? {} : { errors, setErrors }),
  });
  const email = useRef<HTMLInputElement>(null);
  const checkAvailability = useRef(false);
  const failed = ak.useStoreState(form, "submitFailed");
  const succeeded = ak.useStoreState(form, "submitSucceed");
  const [sent, setSent] = useState("nothing");
  const [nickname, setNickname] = useState(false);
  const retry = useRef(false);

  ak.useFormValidate(form, async ({ values }) => {
    const submitting = checkAvailability.current;
    checkAvailability.current = false;
    if (mode === "default" && values.email === "invalid@profile.example") {
      if (!values.nickname) form.setError("nickname", "Nickname required");
      return;
    }
    if (mode === "default" && values.email === "offline@example.com") {
      form.setError("email", "Could not check email");
      if (submitting) {
        await new Promise(requestAnimationFrame);
        throw new Error("Email service unavailable");
      }
      return;
    }
    // Submit checks availability. Blur only checks the format. Commit each
    // cached result separately so both responses reach the controlled form.
    if (immediate && values.email.endsWith("@taken.example")) {
      await new Promise(requestAnimationFrame);
      if (form.getValue(form.names.email) !== values.email) return;
      flushSync(() => setErrors(submitting ? taken : noErrors));
      return;
    }
    // Let the blur check finish after both the validation and submission
    // frames.
    if (!immediate && !email.current?.matches(":focus")) {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      if (form.getValue(form.names.email) !== values.email) return;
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
      validateOnChange={false}
      onReset={() => setSent("nothing")}
      onSubmit={(event) => {
        if (mode === "default") {
          checkAvailability.current = true;
          if (retry.current) {
            retry.current = false;
            form.reset();
            setSent("nothing");
            return;
          }
          requestAnimationFrame(() => email.current?.blur());
          return;
        }
        event.preventDefault();
        requestAnimationFrame(() => {
          checkAvailability.current = true;
          void form.submit();
          if (immediate) {
            email.current?.blur();
          } else {
            requestAnimationFrame(() => email.current?.blur());
          }
        });
      }}
      className="grid gap-2"
    >
      {mode === "delayed" ? (
        // A native field validates on blur without an extra error subscription.
        <>
          <label className="grid gap-2">
            Email
            <input
              {...input.jsx()}
              ref={email}
              defaultValue={form.getValue(form.names.email)}
              onChange={(event) => form.setValue("email", event.target.value)}
              onBlur={() => void form.validate()}
              aria-invalid={!!errors.email}
            />
          </label>
          {errors.email && <p role="alert">{errors.email}</p>}
        </>
      ) : (
        <>
          <ak.FormLabel name={form.names.email}>Email</ak.FormLabel>
          <ak.FormInput {...input.jsx()} ref={email} name={form.names.email} />
          <ak.FormError name={form.names.email} />
        </>
      )}
      {mode !== "default" ? (
        // A native submit button doesn't subscribe to the submitting state.
        <button {...button.jsx({ $kind: "bevel" })} type="submit">
          Save
        </button>
      ) : (
        <ak.FormSubmit {...button.jsx({ $kind: "bevel" })}>Save</ak.FormSubmit>
      )}
      <output>
        Sent: {sent} · Failed: {failed} · Succeeded: {succeeded}
      </output>
      {mode === "default" && (
        <button
          {...button.jsx({ $kind: "bevel" })}
          type="button"
          onClick={() => setNickname(!nickname)}
        >
          {nickname ? "Remove nickname" : "Add nickname"}
        </button>
      )}
      {nickname && (
        <>
          <ak.FormLabel name={form.names.nickname}>Nickname</ak.FormLabel>
          <ak.FormInput {...input.jsx()} name={form.names.nickname} />
        </>
      )}
      {mode === "default" && <ak.FormError name={form.names.nickname} />}
      {mode === "default" && (
        <button
          {...button.jsx({ $kind: "bevel" })}
          type="submit"
          onClick={() => {
            retry.current = true;
          }}
        >
          Retry original email
        </button>
      )}
      {mode === "default" && (
        <button {...button.jsx({ $kind: "bevel" })} type="reset">
          Reset
        </button>
      )}
    </ak.Form>
  );
}

const reserved = { confirm: "Address reserved" };

function ConfirmEmail() {
  const [checkReservations, setCheckReservations] = useState(false);
  const [warning, setWarning] = useState("");
  const [errors, setErrors] = useState<{ confirm?: string | null }>({});
  const form = ak.useFormStore({
    defaultValues: { address: "ada@example.com", confirm: "ada@example.com" },
    errors,
    setErrors: (next) => {
      // Show a preview as a warning until the account check confirms it.
      if (next === reserved) {
        setWarning(reserved.confirm);
        return;
      }
      setErrors(next);
    },
  });
  const [sent, setSent] = useState(false);
  const [finish, setFinish] = useState<() => void>();
  const check = useRef(false);
  const { address, confirm } = ak.useStoreState(form, "values");
  const failed = ak.useStoreState(form, "submitFailed");
  const submitting = ak.useStoreState(form, "submitting");

  ak.useFormValidate(form, async ({ values }) => {
    // Let the user edit the confirmation while the server checks the account.
    if (check.current) {
      check.current = false;
      await new Promise<void>((resolve) => setFinish(() => resolve));
      setFinish(undefined);
      setWarning("");
      const entered = form.getValue("confirm");
      if (checkReservations && entered !== entered.trim()) {
        // Preview the reservation, then confirm the normalized address in the
        // same render.
        form.setErrors(reserved);
        form.setValue("confirm", entered.trim());
        setWarning("");
      }
      const current = form.getState().values;
      if (
        current.address !== values.address ||
        current.confirm !== values.confirm
      ) {
        flushSync(() =>
          setErrors({ confirm: "Address changed. Confirm again." }),
        );
        return;
      }
      if (checkReservations) {
        // The account check confirms the cached result. A separate check for
        // matching addresses then clears the visible error.
        flushSync(() => setErrors(reserved));
        void form.validate();
        return;
      }
    }
    if (values.address !== values.confirm) {
      form.setError("confirm", "Addresses must match");
      // Only the confirmation is invalid. The parent echoes both fields.
      form.setError("address", null);
    }
  });
  ak.useFormSubmit(form, () => setSent(true));

  return (
    <ak.Form
      store={form}
      resetOnSubmit={false}
      validateOnChange={!checkReservations}
      onSubmit={() => {
        check.current = true;
        setSent(false);
      }}
      className="mt-2 grid gap-2"
    >
      <label className="grid gap-2">
        New address
        <input
          {...input.jsx()}
          value={address}
          onChange={(event) => form.setValue("address", event.target.value)}
        />
      </label>
      <label className="grid gap-2">
        Confirmation address
        <input
          {...input.jsx()}
          value={confirm}
          aria-invalid={!!errors.confirm}
          onChange={(event) => form.setValue("confirm", event.target.value)}
        />
      </label>
      {errors.confirm && <p role="alert">{errors.confirm}</p>}
      <label>
        <input
          type="checkbox"
          checked={checkReservations}
          disabled={!!finish}
          onChange={(event) => setCheckReservations(event.target.checked)}
        />{" "}
        Check reserved addresses
      </label>
      {checkReservations && finish && (
        <button
          type="button"
          {...button.jsx({ $kind: "bevel" })}
          onClick={() => form.setErrors(reserved)}
        >
          Preview reservation
        </button>
      )}
      {warning && (
        <>
          <p>{warning}</p>
          <button
            type="button"
            {...button.jsx({ $kind: "bevel" })}
            onClick={() => {
              form.setErrors(errors);
              setWarning("");
            }}
          >
            Dismiss preview
          </button>
        </>
      )}
      <ak.FormSubmit
        {...button.jsx({ $kind: "bevel" })}
        disabled={!address || !confirm || !!finish}
      >
        Confirm
      </ak.FormSubmit>
      {finish && (
        <button
          type="button"
          {...button.jsx({ $kind: "bevel" })}
          onClick={() => finish()}
        >
          Finish account check
        </button>
      )}
      {sent && <p>Address confirmed</p>}
      {!!failed && !sent && !submitting && <p>Confirmation failed</p>}
    </ak.Form>
  );
}

interface DraftProps {
  store: ak.FormStore<{ email: string; name: string }>;
  onClose: () => void;
}

function Draft({ store, onClose }: DraftProps) {
  const draft = ak.useFormStore({ store });
  ak.useFormValidate(draft, async ({ values }) => {
    if (values.email.includes("@")) return;
    await new Promise(requestAnimationFrame);
    draft.setError("email", "Missing @ in draft");
    // The parent receives both the rejected email and the valid name.
    draft.setError("name", values.name ? null : "Name required");
  });
  return (
    <button
      {...button.jsx({ $kind: "bevel" })}
      type="button"
      onClick={() => {
        // Leaving the draft starts a check that outlives the editor.
        const pending = draft.validate();
        flushSync(onClose);
        store.setValue("email", "ada@example.com");
        // Recheck the saved address once the draft check finishes.
        const stop = store.onValidate(async () => {
          await pending;
          await store.validate();
        });
        void store.submit();
        stop();
      }}
    >
      Use saved email instead
    </button>
  );
}

function SavedEmail() {
  const [editing, setEditing] = useState(true);
  const [errors, setErrors] = useState<{ email?: string | null }>({});
  const [sent, setSent] = useState("");
  const form = ak.useFormStore({
    defaultValues: { email: "invalid", name: "Ada" },
    errors,
    setErrors,
  });
  ak.useFormSubmit(form, ({ values }) => setSent(values.email));
  const failed = ak.useStoreState(form, "submitFailed");
  const email = ak.useFormValue(form, "email");
  return (
    <ak.Form
      store={form}
      validateOnChange={false}
      resetOnSubmit={false}
      className="mt-2 grid gap-2"
    >
      <p>Current address: {email}</p>
      {editing && <Draft store={form} onClose={() => setEditing(false)} />}
      {errors.email && <p role="alert">{errors.email}</p>}
      {!!failed && <p>Could not save address</p>}
      {sent && <p>Saved {sent}</p>}
    </ak.Form>
  );
}

export default function Example() {
  const [mode, setMode] = useState<Mode>("default");
  return (
    <div className="grid gap-4">
      <Signup key={mode} mode={mode} />
      <button
        {...button.jsx({ $kind: "bevel" })}
        type="button"
        onClick={() => setMode(modes[mode].next)}
      >
        {modes[mode].label}
      </button>
      <details>
        <summary>Confirm a saved address</summary>
        <ConfirmEmail />
      </details>
      <details>
        <summary>Replace an email draft</summary>
        <SavedEmail />
      </details>
    </div>
  );
}
