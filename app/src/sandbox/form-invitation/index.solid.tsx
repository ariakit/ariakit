import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { createSignal, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

interface Invitation {
  email: string;
  confirm: () => void;
}

function InvitationForm(props: { onClose: () => void }) {
  const form = ak.useFormContext();
  if (!form) {
    throw new Error("Missing invitation form");
  }

  const submitting = ak.useStoreState(form, "submitting");
  const [locked, setLocked] = createSignal(false);
  const [pending, setPending] = createSignal<Invitation>();
  const [sent, setSent] = createSignal("");

  const protectDraft = (event: Event) => {
    if (locked()) {
      event.preventDefault();
    }
  };

  form.useSubmit(async () => {
    const email = form.getValue<string>("user.email");
    await new Promise<void>((confirm) => setPending({ email, confirm }));
    setPending(undefined);
    setSent(email);
  });

  return (
    <ak.Form
      aria-label="Invitation"
      resetOnUnmount
      onSubmit={protectDraft}
      onReset={protectDraft}
      class="grid gap-2"
    >
      <ak.FormLabel name="user.email">Email</ak.FormLabel>
      <ak.FormInput
        name="user.email"
        type="email"
        required
        disabled={locked() || !!pending()}
        aria-describedby="privacy"
        {...styles(input)}
      />
      <ak.FormDescription name="user.email">Work address.</ak.FormDescription>
      <span id="privacy">Only the recipient can use this invitation.</span>
      <ak.FormError name="user.email" />
      <div class="flex flex-wrap gap-2">
        <ak.Button
          {...styles(button)}
          disabled={submitting()}
          onClick={() => setLocked(!locked())}
        >
          {locked() ? "Unlock draft" : "Lock draft"}
        </ak.Button>
        <ak.FormReset {...styles(button)}>Reset</ak.FormReset>
        <ak.FormSubmit {...styles(button)}>Send</ak.FormSubmit>
        <ak.Button
          {...styles(button)}
          disabled={submitting()}
          onClick={props.onClose}
        >
          Close
        </ak.Button>
      </div>
      <Show when={pending()}>
        {(invitation) => (
          <ak.Button {...styles(button)} onClick={() => invitation().confirm()}>
            Confirm invitation to {invitation().email}
          </ak.Button>
        )}
      </Show>
      <output aria-label="Last recipient">{sent()}</output>
    </ak.Form>
  );
}

export default function Example() {
  const [open, setOpen] = createSignal(true);

  return (
    <ak.FormProvider defaultValues={{ user: { email: "" } }}>
      {open() ? (
        <InvitationForm onClose={() => setOpen(false)} />
      ) : (
        <ak.Button {...styles(button)} onClick={() => setOpen(true)}>
          New invitation
        </ak.Button>
      )}
    </ak.FormProvider>
  );
}
