import * as ak from "@ariakit/react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardContent,
  CheckboxCardDescription,
  CheckboxCardGrid,
  CheckboxCardLabel,
  CheckboxCardSlot,
  CheckboxGroup,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  IconBulb,
  IconDeviceSpeaker,
  IconTemperature,
  IconWindow,
} from "@tabler/icons-react";
import { useId, useState } from "react";

const devices = [
  { value: "lights", label: "Lights", on: "80% bright", icon: IconBulb },
  { value: "heating", label: "Heating", on: "21 °C", icon: IconTemperature },
  {
    value: "speaker",
    label: "Speaker",
    on: "Night Jazz",
    icon: IconDeviceSpeaker,
  },
  { value: "blinds", label: "Blinds", on: "Open", icon: IconWindow },
];

export default function Example() {
  const headingId = useId();
  const [enabled, setEnabled] = useState(["lights", "speaker"]);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      className="grid w-96 max-w-full gap-4 shadow-lg"
    >
      <div className="flex items-baseline justify-between gap-3">
        <Heading $level={4} id={headingId}>
          Living room
        </Heading>
        <Text role="status" $ink={70} className="text-sm tabular-nums">
          {enabled.length} on
        </Text>
      </div>
      <CheckboxGroup aria-labelledby={headingId}>
        <ak.CheckboxProvider value={enabled} setValue={setEnabled}>
          <CheckboxCardGrid $minItemSize="8rem">
            {devices.map((device) => (
              <CheckboxCard
                key={device.value}
                $mark="switch"
                name="devices"
                value={device.value}
                $orientation="vertical"
              >
                <CheckboxCardSlot aria-hidden>
                  <device.icon />
                </CheckboxCardSlot>
                <CheckboxCardCheck />
                <CheckboxCardContent>
                  <CheckboxCardLabel>{device.label}</CheckboxCardLabel>
                  <CheckboxCardDescription>
                    {enabled.includes(device.value) ? device.on : "Off"}
                  </CheckboxCardDescription>
                </CheckboxCardContent>
              </CheckboxCard>
            ))}
          </CheckboxCardGrid>
        </ak.CheckboxProvider>
      </CheckboxGroup>
    </Frame>
  );
}
