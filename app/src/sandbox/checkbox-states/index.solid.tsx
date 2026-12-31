import { Checkbox, CheckboxCheck, CheckboxProvider } from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [selected, setSelected] = createSignal<readonly number[]>([1]);
  return (
    <form aria-label="Settings">
      <Checkbox name="alerts" aria-label="Alerts" defaultChecked="mixed" />
      <Checkbox aria-label="Locked" checked="mixed" />
      <Checkbox aria-label="Disabled" disabled defaultChecked />
      <Checkbox<"button">
        aria-label="Indicator"
        render={(props) => <button {...props} />}
      >
        Indicator
        <CheckboxCheck />
        <CheckboxCheck>Active</CheckboxCheck>
        <CheckboxCheck checked={false}>Hidden</CheckboxCheck>
      </Checkbox>
      <Checkbox<"div">
        aria-label="Cancelled"
        render={(props) => <div {...props} />}
        onChange={(event) => event.preventDefault()}
      >
        Cancelled
      </Checkbox>
      <CheckboxProvider value={selected()} setValue={setSelected}>
        <Checkbox aria-label="First" name="items" value={1} />
        <Checkbox aria-label="Second" name="items" value={2} />
        <output>{selected().join(",")}</output>
        <button type="button" onClick={() => setSelected([])}>
          Clear
        </button>
      </CheckboxProvider>
    </form>
  );
}
