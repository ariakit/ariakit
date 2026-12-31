import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { Repeat, createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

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
      <ak.FormInput name={name} required {...styles(input)} />
      {/* Reserve the space so that an error doesn't move the fields below. */}
      <ak.FormError name={name} class="min-h-6" />
    </div>
  );
}

function ParticipantForm() {
  const form = ak.createFormStore({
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
        {...styles(button)}
      >
        Add participant
      </ak.FormPush>
      <Repeat count={count()}>
        {(index) => {
          const names = form.names.participants[index];
          if (!names) return null;

          return (
            <div class="grid grid-cols-2 gap-2">
              <Field name={names.name} label={`Name ${index + 1}`} />
              <Field name={names.email} label={`Email ${index + 1}`} />
            </div>
          );
        }}
      </Repeat>
    </ak.Form>
  );
}

export default function Example() {
  const [open, setOpen] = createSignal(false);

  return (
    <div class="grid gap-4">
      <ak.Button onClick={() => setOpen(true)} {...styles(button)}>
        Edit participants
      </ak.Button>
      {open() && <ParticipantForm />}
    </div>
  );
}
