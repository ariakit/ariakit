import { Checkbox, createCheckboxStore, useStoreState } from "@ariakit/solid";
import "./style.css";

export default function Example() {
  const checkbox = createCheckboxStore();
  const label = useStoreState(checkbox, (state) =>
    state.value ? "Checked" : "Unchecked",
  );
  return (
    <Checkbox<"button">
      store={checkbox}
      class="button"
      render={(props) => <button {...props} />}
    >
      {label()}
    </Checkbox>
  );
}
