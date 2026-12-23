import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { useState } from "react";

const participantCount = 100;

function createParticipant() {
  return { name: "", email: "" };
}

interface FieldProps {
  name: ak.FormInputProps["name"];
  label: string;
}

function Field({ name, label }: FieldProps) {
  return (
    <div>
      <ak.FormLabel name={name}>{label}</ak.FormLabel>
      <ak.FormInput name={name} required {...input.jsx()} />
      {/* Reserve the space so that an error doesn't move the fields below. */}
      <ak.FormError name={name} className="min-h-6" />
    </div>
  );
}

function ParticipantForm() {
  const form = ak.useFormStore({
    defaultValues: {
      participants: Array.from({ length: participantCount }, createParticipant),
    },
  });
  const count = ak.useStoreState(
    form,
    ["values"],
    (state) => state.values.participants.length,
  );
  return (
    <ak.Form store={form} aria-label="Participants">
      <ak.FormPush
        name={form.names.participants}
        value={createParticipant()}
        {...button.jsx()}
      >
        Add participant
      </ak.FormPush>
      {Array.from({ length: count }, (_, index) => {
        const names = form.names.participants[index];
        if (!names) return null;
        return (
          <div key={index} className="grid grid-cols-2 gap-2">
            <Field name={names.name} label={`Name ${index + 1}`} />
            <Field name={names.email} label={`Email ${index + 1}`} />
          </div>
        );
      })}
    </ak.Form>
  );
}

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-4">
      <ak.Button onClick={() => setOpen(true)} {...button.jsx()}>
        Edit participants
      </ak.Button>
      {open && <ParticipantForm />}
    </div>
  );
}
