import * as ak from "@ariakit/react";
import {
  CheckboxDescription,
  CheckboxField,
  CheckboxGroup,
  CheckboxLabel,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { useId, useState } from "react";

const connections = [
  { value: "wifi", label: "Wi-Fi", on: "Connected to Garden 5G" },
  { value: "bluetooth", label: "Bluetooth", on: "Visible to nearby devices" },
  { value: "hotspot", label: "Hotspot", on: "Sharing with 2 devices" },
  { value: "location", label: "Location", on: "Used by 3 apps" },
];

export default function Example() {
  const headingId = useId();
  const [enabled, setEnabled] = useState(["wifi", "location"]);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      className="grid w-80 max-w-full gap-3 shadow-lg"
    >
      <Heading $level={4} id={headingId}>
        Connections
      </Heading>
      <CheckboxGroup aria-labelledby={headingId}>
        {/* The padding of the rows makes the space between them, so a click
            there also reaches a row. */}
        <CheckboxList $gap={0}>
          <ak.CheckboxProvider value={enabled} setValue={setEnabled}>
            {connections.map((connection) => (
              <CheckboxField
                key={connection.value}
                $mark="switch"
                name="connections"
                value={connection.value}
                // The switches line up at the end of the rows.
                className="flex-row-reverse py-2.5"
              >
                <CheckboxLabel>{connection.label}</CheckboxLabel>
                <CheckboxDescription>
                  {enabled.includes(connection.value) ? connection.on : "Off"}
                </CheckboxDescription>
              </CheckboxField>
            ))}
          </ak.CheckboxProvider>
        </CheckboxList>
      </CheckboxGroup>
    </Frame>
  );
}
