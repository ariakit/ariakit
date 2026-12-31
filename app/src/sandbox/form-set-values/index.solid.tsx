import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import { input } from "@ariakit/ui/styles/input";
import { radio, radioField } from "@ariakit/ui/styles/radio";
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

function CodeForm() {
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

function NameForm() {
  const initialValues = { user: { first: "Ada", last: "Lovelace" } };
  const [values, setValues] = createSignal(initialValues);
  const [proposal, setProposal] = createSignal(initialValues);
  const [name, setName] = createSignal("user.first");

  const form = ak.createFormStore({
    get values() {
      return values();
    },
    setValues: setProposal,
  });

  const current = ak.useFormValue<string>(form, name);
  const first = form.useValue<string>(form.names.user.first);

  return (
    <ak.Form store={form} aria-label="Profile" class="grid gap-2">
      <ak.FormLabel name={name()}>
        {name() === "user.first" ? "First name" : "Last name"}
      </ak.FormLabel>
      <ak.FormInput name={name()} {...styles(input)} />
      <output aria-label="Current name">{current()}</output>
      <ak.Button
        {...styles(button)}
        onClick={() => {
          setValues(proposal());
          setName("user.last");
        }}
      >
        Apply {proposal().user.first} {proposal().user.last}
      </ak.Button>
      <output aria-label="Greeting">Hello, {first()}</output>
    </ak.Form>
  );
}

function BookingForm() {
  const [values, setValues] = createSignal({ guest: false, seats: 1 });
  const [notice, setNotice] = createSignal("");
  const form = ak.createFormStore({
    get values() {
      return values();
    },
    setValues(next: ReturnType<typeof values>) {
      if (!next.guest && next.seats === 2) {
        setNotice("Add a guest to reserve two seats");
        return;
      }

      setNotice("");
      setValues(next);
    },
  });

  return (
    <ak.Form store={form} aria-label="Booking" class="grid gap-2">
      <label class="flex gap-2">
        <ak.FormCheckbox name="guest" {...styles(checkbox)} />
        Add a guest
      </label>
      <ak.FormRadioGroup>
        <ak.FormGroupLabel>Seats</ak.FormGroupLabel>
        {[1, 2].map((count) => (
          <label {...styles(radioField)}>
            <ak.FormRadio name="seats" value={count} {...styles(radio)} />
            {count === 1 ? "One seat" : "Two seats"}
          </label>
        ))}
      </ak.FormRadioGroup>
      <output>{notice()}</output>
      <ak.FormReset {...styles(button)}>Reset booking</ak.FormReset>
    </ak.Form>
  );
}

export default function Example() {
  return (
    <div class="grid gap-6">
      <CodeForm />
      <NameForm />
      <BookingForm />
    </div>
  );
}
