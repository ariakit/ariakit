import * as ak from "@ariakit/solid";
import type { GroupProps } from "@ariakit/solid-components/group/group";
import { useGroup } from "@ariakit/solid-components/group/group";
// Forward explicit undefined props through the props helper.
function FieldGroup(props: GroupProps) {
  return <ak.Role.div {...useGroup(props)} />;
}

export default function Example() {
  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <ak.RadioProvider defaultValue="apple">
        <ak.RadioGroup>
          <ak.RadioGroupLabel>Favorite fruit</ak.RadioGroupLabel>
          <label>
            <ak.Radio value="apple" /> Apple
          </label>
          <label>
            <ak.Radio value="orange" /> Orange
          </label>
        </ak.RadioGroup>
      </ak.RadioProvider>

      <ak.RadioProvider defaultValue="standard">
        <ak.RadioGroup aria-label="Shipping speed">
          <ak.RadioGroupLabel>Shipping</ak.RadioGroupLabel>
          <label>
            <ak.Radio value="standard" /> Standard
          </label>
          <label>
            <ak.Radio value="express" /> Express
          </label>
        </ak.RadioGroup>
      </ak.RadioProvider>

      {/* Ariakit UI segmented controls render RadioGroup with a ButtonGroup,
          which is a Group. The label registers with that inner Group. */}
      <ak.RadioProvider defaultValue="list">
        <ak.RadioGroup render={(props) => <ak.Group {...props} />}>
          <ak.RadioGroupLabel>View</ak.RadioGroupLabel>
          <label>
            <ak.Radio value="list" /> List
          </label>
          <label>
            <ak.Radio value="grid" /> Grid
          </label>
        </ak.RadioGroup>
      </ak.RadioProvider>

      <ak.RadioProvider defaultValue="card">
        <ak.RadioGroup render={(props) => <FieldGroup {...props} />}>
          <ak.RadioGroupLabel>Payment method</ak.RadioGroupLabel>
          <label>
            <ak.Radio value="card" /> Card
          </label>
          <label>
            <ak.Radio value="bank" /> Bank transfer
          </label>
        </ak.RadioGroup>
      </ak.RadioProvider>

      <ak.Group>
        <ak.GroupLabel>Notifications</ak.GroupLabel>
        <ak.RadioProvider defaultValue="daily">
          <ak.RadioGroup>
            <ak.RadioGroupLabel>Email frequency</ak.RadioGroupLabel>
            <label>
              <ak.Radio value="daily" /> Daily
            </label>
            <label>
              <ak.Radio value="weekly" /> Weekly
            </label>
          </ak.RadioGroup>
        </ak.RadioProvider>
      </ak.Group>
    </div>
  );
}
