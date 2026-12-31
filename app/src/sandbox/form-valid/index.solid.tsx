import * as Ariakit from "@ariakit/solid";

export default function Example() {
  const form = Ariakit.createFormStore({
    defaultValues: { name: "", email: "" },
  });

  const valid = Ariakit.useStoreState(form, (state) => {
    const pristine = Object.keys(state.touched).length === 0;
    if (pristine) return false;
    return state.valid;
  });

  return (
    <Ariakit.Form
      store={form}
      aria-labelledby="add-new-participant"
      class="wrapper"
    >
      <h2 id="add-new-participant" class="heading">
        Add new participant
      </h2>
      <div class="field">
        <Ariakit.FormLabel name={form.names.name}>Name</Ariakit.FormLabel>
        <Ariakit.FormInput
          name={form.names.name}
          placeholder="John Doe"
          class="input"
          required
        />
        <Ariakit.FormError name={form.names.name} class="error" />
      </div>
      <div class="field">
        <Ariakit.FormLabel name={form.names.email}>Email</Ariakit.FormLabel>
        <Ariakit.FormInput
          type="text"
          name={form.names.email}
          placeholder="johndoe@example.com"
          class="input"
          required
        />
        <Ariakit.FormError name={form.names.email} class="error" />
      </div>
      <div class="buttons">
        <Ariakit.FormReset class="button secondary reset">
          Reset
        </Ariakit.FormReset>
        <Ariakit.FormSubmit class="button" disabled={!valid()}>
          Add
        </Ariakit.FormSubmit>
      </div>
    </Ariakit.Form>
  );
}
