import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [locked, setLocked] = createSignal(false);
  const [requested, setRequested] = createSignal("");
  return (
    <form
      onReset={() => {
        setLocked(false);
        setRequested("");
      }}
    >
      <label for="email">Email</label>
      <input id="email" name="email" type="email" />
      <Ariakit.ComboboxProvider<string>
        defaultSelectedValue="Student"
        selectedValue={locked() ? "Student" : undefined}
        setSelectedValue={setRequested}
      >
        <Ariakit.ComboboxSelectLabel>Role</Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect name="role" />
        <Ariakit.ComboboxPopover sameWidth>
          <Ariakit.ComboboxItem value="Student" />
          <Ariakit.ComboboxItem value="Tutor" />
          <Ariakit.ComboboxItem value="Parent" />
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <label>
        <input
          type="checkbox"
          checked={locked()}
          onChange={(event) => setLocked(event.currentTarget.checked)}
        />
        Lock role
      </label>
      <button type="reset" tabindex={0}>
        Reset
      </button>
      <output>Requested role: {requested()}</output>
    </form>
  );
}
