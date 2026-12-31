import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { radio, radioField } from "@ariakit/ui/styles/radio";
import { For, Show, createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function SignUpForm() {
  // The email has no default value, so a submission doesn't mark it as touched
  // until the user types in it.
  const form = ak.createFormStore({
    defaultValues: { phone: "", nickname: "" },
  });
  const email = ak.useFormValue<string | undefined>(form, "email");
  const submitting = ak.useStoreState(form, "submitting");
  const failedCount = ak.useStoreState(form, "submitFailed");
  const [detail, setDetail] = createSignal<"phone" | "nickname">();

  // Both rules can reject a field that isn't mounted, so a submission can fail
  // while no field in the form is invalid.
  ak.useFormValidate(form, () => {
    if (!form.getValue(form.names.phone)) {
      form.setError(form.names.phone, "Add a phone number to sign up");
    }
    if (email()?.startsWith("team@") && !form.getValue(form.names.nickname)) {
      form.setError(form.names.nickname, "Add a nickname for a team email");
    }
  });

  // Submits the store without a submit event on the form, and shows the missing
  // field when the submission fails.
  const saveDraft = async () => {
    if (await form.submit()) return;
    setDetail("phone");
  };

  return (
    <ak.Form
      store={form}
      aria-label="Sign up"
      class="grid max-w-80 justify-items-start gap-4"
    >
      <div class="grid gap-1">
        <ak.FormLabel name="email">Email</ak.FormLabel>
        <ak.FormInput
          name="email"
          value={email() ?? ""}
          required
          {...styles(input)}
        />
        <ak.FormError name="email" />
        {/* Adds and removes a form item while the submission is pending. */}
        {submitting() && (
          <ak.FormDescription name="email">
            Checking your details
          </ak.FormDescription>
        )}
      </div>
      {/* Shows one detail at a time, reusing the input for both. */}
      <Show when={detail()}>
        {(field) => (
          <div class="grid gap-1">
            <ak.FormLabel name={field()}>
              {field() === "phone" ? "Phone" : "Nickname"}
            </ak.FormLabel>
            <ak.FormInput name={field()} {...styles(input)} />
          </div>
        )}
      </Show>
      <ak.FormError name={form.names.phone} />
      <ak.FormError name={form.names.nickname} />
      <div class="flex flex-wrap gap-2">
        <ak.Button
          {...styles(button, { $lightnessPush: true })}
          onClick={() => setDetail("phone")}
        >
          Edit phone
        </ak.Button>
        <ak.Button
          {...styles(button, { $lightnessPush: true })}
          onClick={() => setDetail("nickname")}
        >
          Edit nickname
        </ak.Button>
        <ak.Button
          {...styles(button, { $lightnessPush: true })}
          onClick={saveDraft}
        >
          Save draft
        </ak.Button>
        <ak.FormSubmit {...styles(button, { $lightnessPush: true })}>
          Sign up
        </ak.FormSubmit>
      </div>
      <p>Failed submissions: {failedCount()}</p>
    </ak.Form>
  );
}

// The username check and the save stay pending until the visible button
// finishes them, so two submissions can overlap. A native button submits again
// while the first submission is pending, unlike FormSubmit.
function UsernameForm() {
  const form = ak.createFormStore({
    defaultValues: { username: "jane", password: "" },
    // Registers the password before its input mounts.
    defaultItems: [{ id: "password", type: "field", name: "password" }],
  });

  const failedCount = ak.useStoreState(form, "submitFailed");
  const requests: Array<() => void> = [];
  const [requestCount, setRequestCount] = createSignal(0);
  const [showPassword, setShowPassword] = createSignal(false);

  const waitForServer = () =>
    new Promise<void>((resolve) => {
      requests.push(resolve);
      setRequestCount(requests.length);
    });

  const finishOldestRequest = () => {
    const resolve = requests.shift();
    setRequestCount(requests.length);
    resolve?.();
  };

  ak.useFormValidate(form, async ({ values }) => {
    await waitForServer();
    if (values.username !== "marta") return;
    form.setError(form.names.username, "Username is taken");
  });

  ak.useFormSubmit(form, async () => {
    await waitForServer();
    form.setError(form.names.password, "Enter your password to continue");
  });

  return (
    <ak.Form
      store={form}
      aria-label="Change username"
      validateOnChange={false}
      validateOnBlur={false}
      class="grid max-w-80 justify-items-start gap-4"
    >
      <div class="grid gap-1">
        <ak.FormLabel name={form.names.username}>Username</ak.FormLabel>
        <ak.FormInput name={form.names.username} {...styles(input)} />
        <ak.FormError name={form.names.username} />
      </div>
      {showPassword() && (
        <div class="grid gap-1">
          <ak.FormLabel name={form.names.password}>Password</ak.FormLabel>
          <ak.FormInput
            id="password"
            name={form.names.password}
            {...styles(input)}
          />
        </div>
      )}
      <ak.FormError name={form.names.password} />
      <div class="flex flex-wrap gap-2">
        <button type="submit" {...styles(button, { $lightnessPush: true })}>
          Save username
        </button>
        <ak.Button
          {...styles(button, { $lightnessPush: true })}
          onClick={() => setShowPassword(true)}
        >
          Enter password
        </ak.Button>
        <ak.Button
          {...styles(button, { $lightnessPush: true })}
          onClick={finishOldestRequest}
        >
          Finish oldest request
        </ak.Button>
      </div>
      <p>
        {`Pending requests: ${requestCount()} | Failed saves: ${failedCount()}`}
      </p>
    </ak.Form>
  );
}

// No color is selected at first, so a submission rejects the group without
// marking it as touched. Each radio is a separate form item with the same name.
function ColorForm() {
  const form = ak.createFormStore({ defaultValues: {} });
  const failedCount = ak.useStoreState(form, "submitFailed");
  const [colors, setColors] = createSignal(["Red", "Blue"]);
  const [showColors, setShowColors] = createSignal(true);

  ak.useFormValidate(form, () => {
    if (form.getValue("color")) return;
    form.setError("color", "Pick a color");
  });

  return (
    <ak.Form
      store={form}
      aria-label="Choose color"
      class="grid max-w-80 justify-items-start gap-4"
    >
      <ak.Button
        {...styles(button, { $lightnessPush: true })}
        onClick={() => setShowColors(!showColors())}
      >
        Toggle colors
      </ak.Button>
      {showColors() && (
        <ak.FormRadioGroup class="grid gap-1">
          <ak.FormGroupLabel>Color</ak.FormGroupLabel>
          <For each={colors()}>
            {(color) => (
              <label {...styles(radioField)}>
                <ak.FormRadio name="color" value={color} {...styles(radio)} />
                {color}
              </label>
            )}
          </For>
          <ak.FormError name="color" />
        </ak.FormRadioGroup>
      )}
      <div class="flex flex-wrap gap-2">
        <ak.Button
          {...styles(button, { $lightnessPush: true })}
          onClick={() => setColors(["Red", "Blue", "Green"])}
        >
          More colors
        </ak.Button>
        <ak.FormSubmit {...styles(button, { $lightnessPush: true })}>
          Save color
        </ak.FormSubmit>
      </div>
      <p>Failed color changes: {failedCount()}</p>
    </ak.Form>
  );
}

// Registers the fields in a different order than the document. The phone never
// mounts, so it has no position in the document.
function CompanyForm() {
  const form = ak.createFormStore({
    defaultValues: { city: "", phone: "", company: "" },
    defaultItems: [
      { id: "city", type: "field", name: "city" },
      { id: "phone", type: "field", name: "phone" },
      { id: "company", type: "field", name: "company" },
    ],
  });

  const failedCount = ak.useStoreState(form, "submitFailed");
  const [showFields, setShowFields] = createSignal(false);

  ak.useFormValidate(form, () => {
    for (const name of [
      form.names.city,
      form.names.phone,
      form.names.company,
    ]) {
      if (form.getValue(name)) continue;
      form.setError(name, "Fill in this field");
    }
  });

  return (
    <ak.Form
      store={form}
      aria-label="Company profile"
      class="grid max-w-80 justify-items-start gap-4"
    >
      {showFields() && (
        <>
          <div class="grid gap-1">
            <ak.FormLabel name={form.names.company}>Company</ak.FormLabel>
            <ak.FormInput
              id="company"
              name={form.names.company}
              {...styles(input)}
            />
          </div>
          <div class="grid gap-1">
            <ak.FormLabel name={form.names.city}>City</ak.FormLabel>
            <ak.FormInput id="city" name={form.names.city} {...styles(input)} />
          </div>
        </>
      )}
      <div class="flex flex-wrap gap-2">
        <ak.Button
          {...styles(button, { $lightnessPush: true })}
          onClick={() => setShowFields(true)}
        >
          Edit company
        </ak.Button>
        <ak.FormSubmit {...styles(button, { $lightnessPush: true })}>
          Save company
        </ak.FormSubmit>
      </div>
      <p>Failed company changes: {failedCount()}</p>
    </ak.Form>
  );
}

export default function Example() {
  return (
    <div class="grid gap-12">
      <SignUpForm />
      <UsernameForm />
      <ColorForm />
      <CompanyForm />
    </div>
  );
}
