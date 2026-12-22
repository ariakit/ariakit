import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { useMemo, useState } from "react";

interface FieldProps {
  name: string;
  label: string;
}

function Field({ name, label }: FieldProps) {
  return (
    <div className="grid gap-1">
      <ak.FormLabel name={name}>{label}</ak.FormLabel>
      <ak.FormInput name={name} required {...input.jsx()} />
      <ak.FormError name={name} />
    </div>
  );
}

function useErrorHistory(labels: Record<string, string>) {
  const [history, setHistory] = useState<string[]>([]);
  const addErrors = (errors: Record<string, unknown>) => {
    const names = Object.keys(labels).filter((name) => errors[name]);
    if (!names.length) return;
    const update = names.map((name) => labels[name]).join(", ");
    setHistory((history) => [...history, update]);
  };
  return [history, addErrors] as const;
}

interface ErrorHistoryProps {
  id: string;
  label: string;
  history: string[];
}

function ErrorHistory({ id, label, history }: ErrorHistoryProps) {
  return (
    <div>
      <h2 id={id}>{label}</h2>
      <ol aria-labelledby={id}>
        {history.map((update, index) => (
          <li key={index}>{update}</li>
        ))}
      </ol>
    </div>
  );
}

const contactLabels = { name: "Name", email: "Email", phone: "Phone" };

function ContactForm() {
  const [history, addErrors] = useErrorHistory(contactLabels);
  const form = ak.useFormStore({
    defaultValues: { name: "", email: "", phone: "" },
    setErrors: addErrors,
  });
  // Runs after the native validation of the fields, so it can read and replace
  // their errors.
  ak.useFormValidate(form, () => {
    if (!form.getError(form.names.phone)) return;
    form.setError(form.names.phone, "Add a phone number");
  });
  return (
    <ak.Form store={form} aria-label="Contact" className="grid gap-4">
      {Object.entries(contactLabels).map(([name, label]) => (
        <Field key={name} name={name} label={label} />
      ))}
      <ak.FormSubmit {...button.jsx()}>Save contact</ak.FormSubmit>
      <ErrorHistory
        id="contact-history"
        label="Contact error updates"
        history={history}
      />
    </ak.Form>
  );
}

const addressLabels = {
  city: "City",
  home: "Home street",
  work: "Work street",
};

interface CityLookupProps {
  store: ak.FormStore;
}

function CityLookup({ store }: CityLookupProps) {
  const [status, setStatus] = useState("Not checked");
  ak.useFormValidate(store, async () => {
    const hasError = !!store.getError("city");
    setStatus(hasError ? "Checking a missing city" : "Checking the city");
    await new Promise((resolve) => setTimeout(resolve, 300));
    setStatus("Checked");
  });
  return <p>Lookup: {status}</p>;
}

function AddressForm() {
  const [street, setStreet] = useState<"home" | "work">("home");
  const [history, addErrors] = useErrorHistory(addressLabels);
  const form = ak.useFormStore({
    defaultValues: { city: "", home: "", work: "" },
    setErrors: addErrors,
  });
  return (
    <ak.Form store={form} aria-label="Address" className="grid gap-4">
      <Field name="city" label={addressLabels.city} />
      <CityLookup store={form} />
      {/* React reuses the same field for both streets. */}
      <Field name={street} label={addressLabels[street]} />
      <ak.Button onClick={() => setStreet("work")} {...button.jsx()}>
        Use the work address
      </ak.Button>
      <ak.FormSubmit {...button.jsx()}>Save address</ak.FormSubmit>
      <ErrorHistory
        id="address-history"
        label="Address error updates"
        history={history}
      />
    </ak.Form>
  );
}

function LoggedForm() {
  const [count, setCount] = useState(0);
  const form = ak.useFormStore({ defaultValues: { coupon: "" } });
  // Wraps the validation callbacks to count them, so the store can't see the
  // private properties of the callbacks that the fields register.
  const loggedForm = useMemo<typeof form>(
    () => ({
      ...form,
      onValidate: (callback) =>
        form.onValidate(async (state) => {
          setCount((count) => count + 1);
          await callback(state);
        }),
    }),
    [form],
  );
  return (
    <ak.Form store={loggedForm} aria-label="Coupon" className="grid gap-4">
      <Field name="coupon" label="Coupon" />
      <ak.FormSubmit {...button.jsx()}>Save coupon</ak.FormSubmit>
      <p>Callbacks: {count}</p>
    </ak.Form>
  );
}

export default function Example() {
  return (
    <div className="grid gap-8">
      <ContactForm />
      <AddressForm />
      <LoggedForm />
    </div>
  );
}
