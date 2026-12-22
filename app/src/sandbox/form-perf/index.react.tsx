import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import { input } from "@ariakit/ui/styles/input";
import { useState } from "react";

const participantCount = 100;
const permissionCount = 200;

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

function PermissionForm() {
  const form = ak.useFormStore({
    defaultValues: { permissions: [] as string[] },
  });
  return (
    <ak.Form store={form} aria-label="Permissions">
      <ak.FormGroup>
        <ak.FormGroupLabel>Permissions</ak.FormGroupLabel>
        {Array.from({ length: permissionCount }, (_, index) => (
          <label key={index} className="flex gap-2">
            <ak.FormCheckbox
              name={form.names.permissions}
              value={`permission-${index + 1}`}
              {...checkbox.jsx()}
            />
            Permission {index + 1}
          </label>
        ))}
      </ak.FormGroup>
    </ak.Form>
  );
}

export default function Example() {
  const [form, setForm] = useState<"participants" | "permissions">();
  return (
    <div className="grid gap-4">
      <div className="flex gap-2">
        <ak.Button onClick={() => setForm("participants")} {...button.jsx()}>
          Edit participants
        </ak.Button>
        <ak.Button onClick={() => setForm("permissions")} {...button.jsx()}>
          Edit permissions
        </ak.Button>
      </div>
      {form === "participants" && <ParticipantForm />}
      {form === "permissions" && <PermissionForm />}
    </div>
  );
}
