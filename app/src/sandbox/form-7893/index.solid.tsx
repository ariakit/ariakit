import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

const takenUsernames = ["marta"];

interface PendingCheck {
  cancel: () => void;
  finish: () => void;
}

// The username check is cancelled whenever the form validates again, like a
// debounced server call. The visible button stands in for the server response
// so the pending state can be inspected before it settles.
function UsernameForm() {
  const form = Ariakit.createFormStore({ defaultValues: { username: "" } });
  const validating = Ariakit.useStoreState(form, "validating");
  const valid = Ariakit.useStoreState(form, "valid");
  let pendingCheck: PendingCheck | null = null;
  const [checking, setChecking] = createSignal(false);

  Ariakit.useFormValidate(form, async ({ values }) => {
    pendingCheck?.cancel();
    setChecking(true);
    const finished = await new Promise<boolean>((resolve) => {
      pendingCheck = {
        cancel: () => resolve(false),
        finish: () => resolve(true),
      };
    });

    // A newer check replaced this one.
    if (!finished) return;
    pendingCheck = null;
    setChecking(false);
    if (takenUsernames.includes(values.username.toLowerCase())) {
      form.setError(form.names.username, "Username is taken");
    }
  });

  return (
    <Ariakit.Form store={form} aria-label="Add user" class="wrapper">
      <div class="field">
        <Ariakit.FormLabel name={form.names.username}>
          Username
        </Ariakit.FormLabel>
        <Ariakit.FormInput name={form.names.username} class="input" />
        <Ariakit.FormError name={form.names.username} class="error" />
      </div>
      <p>
        {`Username check: ${checking() ? "pending" : "idle"} | Validating: ${
          validating() ? "yes" : "no"
        }`}
      </p>
      <div class="buttons">
        <button
          type="button"
          class="button secondary"
          onClick={() => pendingCheck?.finish()}
        >
          Finish username check
        </button>
        <Ariakit.FormSubmit class="button" disabled={validating() || !valid()}>
          Add
        </Ariakit.FormSubmit>
      </div>
    </Ariakit.Form>
  );
}

// Pressing Enter saves the draft and moving focus out of the input autosaves
// it, so both saves can be pending at the same time. The visible button stands
// in for the server response to the oldest pending save.
function DraftForm() {
  const form = Ariakit.createFormStore({ defaultValues: { draft: "" } });
  const submitting = Ariakit.useStoreState(form, "submitting");
  const pendingSaves: Array<() => void> = [];
  const [pendingCount, setPendingCount] = createSignal(0);
  const [completedCount, setCompletedCount] = createSignal(0);

  Ariakit.useFormSubmit(form, async () => {
    await new Promise<void>((resolve) => {
      pendingSaves.push(resolve);
      setPendingCount(pendingSaves.length);
    });
    setCompletedCount((count) => count + 1);
  });

  const finishOldestSave = () => {
    const resolve = pendingSaves.shift();
    setPendingCount(pendingSaves.length);
    resolve?.();
  };

  return (
    <Ariakit.Form store={form} aria-label="Edit draft" class="wrapper">
      <div class="field">
        <Ariakit.FormLabel name={form.names.draft}>Draft</Ariakit.FormLabel>
        <Ariakit.FormInput
          name={form.names.draft}
          class="input"
          onBlur={() => void form.submit()}
        />
      </div>
      <p>
        {`Pending saves: ${pendingCount()} | Submitting: ${
          submitting() ? "yes" : "no"
        } | Completed: ${completedCount()}`}
      </p>
      <div class="buttons">
        <Ariakit.FormSubmit class="button">Save draft</Ariakit.FormSubmit>
        <button
          type="button"
          class="button secondary"
          onClick={finishOldestSave}
        >
          Finish oldest save
        </button>
      </div>
    </Ariakit.Form>
  );
}

export default function Example() {
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "32px" }}>
      <UsernameForm />
      <DraftForm />
    </div>
  );
}
